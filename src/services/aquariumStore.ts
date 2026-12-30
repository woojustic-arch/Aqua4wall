import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AquariumSettings,
  Creature,
  CreatureSize,
  DEFAULT_SETTINGS,
  FacingDirection,
  MovementMode,
} from '../types/aquarium';
import { createSampleCreatures } from '../data/builtInCreatures';

const STORAGE_KEY_CREATURES = 'aquawall_creatures_v2';
const STORAGE_KEY_SETTINGS = 'aquawall_settings_v2';
const STORAGE_KEY_FACING_MAP = 'aquawall_facing_map_v1';
const BROADCAST_CHANNEL_NAME = 'aquawall_realtime_sync';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

let supabaseClient: SupabaseClient | null = null;
if (isSupabaseConfigured && SUPABASE_URL && SUPABASE_ANON_KEY) {
  supabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

interface SupabaseCreatureRow {
  id: string;
  name: string;
  image_url: string;
  movement_type: MovementMode;
  size: CreatureSize;
  facing_direction?: FacingDirection | null;
  is_visible: boolean;
  is_preset: boolean;
  created_at: string;
}

function readFacingMap(): Record<string, FacingDirection> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_FACING_MAP);
    return raw ? (JSON.parse(raw) as Record<string, FacingDirection>) : {};
  } catch {
    return {};
  }
}

function saveFacingOverride(id: string, dir: FacingDirection) {
  try {
    const map = readFacingMap();
    map[id] = dir;
    localStorage.setItem(STORAGE_KEY_FACING_MAP, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function mapRowToCreature(row: SupabaseCreatureRow): Creature {
  const facingMap = readFacingMap();
  const dir: FacingDirection =
    row.facing_direction === 'left' || row.facing_direction === 'right'
      ? row.facing_direction
      : facingMap[row.id] ?? 'right';
  return {
    id: row.id,
    name: row.name,
    imageUrl: row.image_url,
    movementMode: row.movement_type,
    size: row.size,
    facingDirection: dir,
    visible: row.is_visible ?? true,
    isSample: row.is_preset ?? false,
    createdAt: row.created_at,
  };
}

function readLocalCreatures(): Creature[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CREATURES);
    if (!raw) {
      const samples = createSampleCreatures();
      localStorage.setItem(STORAGE_KEY_CREATURES, JSON.stringify(samples));
      return samples;
    }
    const parsed = JSON.parse(raw) as Array<Partial<Creature>>;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const samples = createSampleCreatures();
      localStorage.setItem(STORAGE_KEY_CREATURES, JSON.stringify(samples));
      return samples;
    }
    return parsed.map((c) => ({
      ...(c as Creature),
      facingDirection: c.facingDirection === 'left' ? 'left' : 'right',
      visible: c.visible ?? true,
    }));
  } catch {
    return createSampleCreatures();
  }
}

function writeLocalCreatures(creatures: Creature[]) {
  try {
    localStorage.setItem(STORAGE_KEY_CREATURES, JSON.stringify(creatures));
  } catch {
    // Handle storage quota gracefully
  }
}

export function loadSettings(): AquariumSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AquariumSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AquariumSettings) {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  return new BroadcastChannel(BROADCAST_CHANNEL_NAME);
}

function notifyLocalChange(event: { type: 'added' | 'updated' | 'deleted' | 'reload'; creature?: Creature; id?: string }) {
  const ch = getBroadcastChannel();
  if (!ch) return;
  ch.postMessage(event);
  ch.close();
}

export async function fetchCreatures(): Promise<Creature[]> {
  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from('creatures')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      if (data && data.length > 0) {
        return (data as SupabaseCreatureRow[]).map(mapRowToCreature);
      }
      return createSampleCreatures();
    } catch {
      return readLocalCreatures();
    }
  }
  return readLocalCreatures();
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/data:(.*?);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function addCreature(input: {
  name: string;
  imageDataUrl: string;
  movementMode: MovementMode;
  size: CreatureSize;
  facingDirection: FacingDirection;
}): Promise<Creature> {
  const trimmedName = input.name.trim().slice(0, 12) || '深海小夥伴';

  if (supabaseClient) {
    try {
      const id = crypto.randomUUID();
      let imageUrl = input.imageDataUrl;

      // Upload transparent PNG to Supabase Storage bucket `creatures`
      if (input.imageDataUrl.startsWith('data:image/')) {
        const blob = dataUrlToBlob(input.imageDataUrl);
        const filePath = `${id}.png`;
        const { error: uploadError } = await supabaseClient.storage
          .from('creatures')
          .upload(filePath, blob, { contentType: 'image/png', upsert: true });

        if (!uploadError) {
          const { data: pubData } = supabaseClient.storage
            .from('creatures')
            .getPublicUrl(filePath);
          if (pubData?.publicUrl) {
            imageUrl = pubData.publicUrl;
          }
        }
      }

      saveFacingOverride(id, input.facingDirection);

      // Try inserting with facing_direction; gracefully retry without it if schema hasn't added the column yet
      let insertRes = await supabaseClient
        .from('creatures')
        .insert({
          id,
          name: trimmedName,
          image_url: imageUrl,
          movement_type: input.movementMode,
          size: input.size,
          facing_direction: input.facingDirection,
          is_visible: true,
          is_preset: false,
        })
        .select('*')
        .single();

      if (insertRes.error) {
        insertRes = await supabaseClient
          .from('creatures')
          .insert({
            id,
            name: trimmedName,
            image_url: imageUrl,
            movement_type: input.movementMode,
            size: input.size,
            is_visible: true,
            is_preset: false,
          })
          .select('*')
          .single();
      }

      if (insertRes.error) throw insertRes.error;
      const created = {
        ...mapRowToCreature(insertRes.data as SupabaseCreatureRow),
        facingDirection: input.facingDirection,
      };
      notifyLocalChange({ type: 'added', creature: created });
      return created;
    } catch {
      // Fall through to local persistence if Supabase fails
    }
  }

  const created: Creature = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmedName,
    imageUrl: input.imageDataUrl,
    movementMode: input.movementMode,
    size: input.size,
    facingDirection: input.facingDirection,
    visible: true,
    createdAt: new Date().toISOString(),
  };

  saveFacingOverride(created.id, created.facingDirection);
  const current = readLocalCreatures();
  writeLocalCreatures([...current, created]);
  notifyLocalChange({ type: 'added', creature: created });
  return created;
}

export async function updateCreature(
  id: string,
  patch: {
    name?: string;
    movementMode?: MovementMode;
    size?: CreatureSize;
    facingDirection?: FacingDirection;
    visible?: boolean;
  }
): Promise<void> {
  if (patch.facingDirection) {
    saveFacingOverride(id, patch.facingDirection);
  }

  if (supabaseClient && !id.startsWith('sample-') && !id.startsWith('local-')) {
    try {
      const payload: Record<string, unknown> = {};
      if (patch.name !== undefined) payload.name = patch.name.trim().slice(0, 12) || '深海小夥伴';
      if (patch.movementMode !== undefined) payload.movement_type = patch.movementMode;
      if (patch.size !== undefined) payload.size = patch.size;
      if (patch.visible !== undefined) payload.is_visible = patch.visible;

      if (patch.facingDirection !== undefined) {
        const res = await supabaseClient
          .from('creatures')
          .update({ ...payload, facing_direction: patch.facingDirection })
          .eq('id', id);
        if (res.error && Object.keys(payload).length > 0) {
          await supabaseClient.from('creatures').update(payload).eq('id', id);
        }
      } else if (Object.keys(payload).length > 0) {
        await supabaseClient.from('creatures').update(payload).eq('id', id);
      }
      notifyLocalChange({ type: 'reload' });
      return;
    } catch {
      // fallback local
    }
  }

  const current = readLocalCreatures();
  const updated = current.map((c) => {
    if (c.id !== id) return c;
    return {
      ...c,
      ...(patch.name !== undefined ? { name: patch.name.trim().slice(0, 12) || c.name } : {}),
      ...(patch.movementMode !== undefined ? { movementMode: patch.movementMode } : {}),
      ...(patch.size !== undefined ? { size: patch.size } : {}),
      ...(patch.facingDirection !== undefined ? { facingDirection: patch.facingDirection } : {}),
      ...(patch.visible !== undefined ? { visible: patch.visible } : {}),
    };
  });
  writeLocalCreatures(updated);
  notifyLocalChange({ type: 'reload' });
}

export async function toggleCreatureVisibility(id: string, visible: boolean): Promise<void> {
  if (supabaseClient && !id.startsWith('sample-') && !id.startsWith('local-')) {
    try {
      await supabaseClient.from('creatures').update({ is_visible: visible }).eq('id', id);
      return;
    } catch {
      // fallback local
    }
  }

  const current = readLocalCreatures();
  const updated = current.map((c) => (c.id === id ? { ...c, visible } : c));
  writeLocalCreatures(updated);
  notifyLocalChange({ type: 'reload' });
}

export async function deleteCreature(id: string): Promise<void> {
  if (supabaseClient && !id.startsWith('sample-') && !id.startsWith('local-')) {
    try {
      await supabaseClient.from('creatures').delete().eq('id', id);
      await supabaseClient.storage.from('creatures').remove([`${id}.png`]);
      return;
    } catch {
      // fallback local
    }
  }

  const current = readLocalCreatures();
  const next = current.filter((c) => c.id !== id);
  writeLocalCreatures(next);
  notifyLocalChange({ type: 'deleted', id });
}

export function restoreSampleCreatures(): Creature[] {
  const samples = createSampleCreatures();
  writeLocalCreatures(samples);
  notifyLocalChange({ type: 'reload' });
  return samples;
}

export function subscribeToCreatures(callbacks: {
  onAdd: (creature: Creature) => void;
  onUpdate: (creature: Creature) => void;
  onDelete: (id: string) => void;
  onReload: () => void;
}): () => void {
  const cleanups: Array<() => void> = [];

  // 1. Local multi-tab BroadcastChannel sync (instant local demo!)
  const channel = getBroadcastChannel();
  if (channel) {
    channel.onmessage = (e) => {
      const msg = e.data as {
        type: 'added' | 'updated' | 'deleted' | 'reload';
        creature?: Creature;
        id?: string;
      };
      if (msg.type === 'added' && msg.creature) callbacks.onAdd(msg.creature);
      else if (msg.type === 'updated' && msg.creature) callbacks.onUpdate(msg.creature);
      else if (msg.type === 'deleted' && msg.id) callbacks.onDelete(msg.id);
      else if (msg.type === 'reload') callbacks.onReload();
    };
    cleanups.push(() => channel.close());
  }

  // 2. Fallback storage event across tabs
  const storageHandler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_CREATURES) callbacks.onReload();
  };
  window.addEventListener('storage', storageHandler);
  cleanups.push(() => window.removeEventListener('storage', storageHandler));

  // 3. Supabase Realtime subscription (production multi-device sync!)
  if (supabaseClient) {
    const sub = supabaseClient
      .channel('aquawall-creatures-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'creatures' },
        (payload) => {
          callbacks.onAdd(mapRowToCreature(payload.new as SupabaseCreatureRow));
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'creatures' },
        (payload) => {
          callbacks.onUpdate(mapRowToCreature(payload.new as SupabaseCreatureRow));
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'creatures' },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (oldRow?.id) callbacks.onDelete(oldRow.id);
        }
      )
      .subscribe();

    cleanups.push(() => {
      supabaseClient?.removeChannel(sub);
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
