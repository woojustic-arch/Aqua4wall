import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AquariumSettings,
  Creature,
  CreatureSize,
  DEFAULT_SETTINGS,
  FacingDirection,
  GrowthCurveHours,
  MovementMode,
  TimeMode,
} from '../types/aquarium';
import { createSampleCreatures, randomizePresetShiniesOnLoad } from '../data/builtInCreatures';

const STORAGE_KEY_CREATURES = 'aquawall_creatures_v5';
const STORAGE_KEY_SETTINGS = 'aquawall_settings_v4';
const STORAGE_KEY_META_MAP = 'aquawall_creature_meta_v1';
const BROADCAST_CHANNEL_NAME = 'aquawall_realtime_sync';

const RAW_SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_URL = RAW_SUPABASE_URL?.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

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

interface LocalCreatureMeta {
  facingDirection?: FacingDirection;
  growthHours?: GrowthCurveHours;
  soundId?: string;
}

function readMetaMap(): Record<string, LocalCreatureMeta> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_META_MAP);
    return raw ? (JSON.parse(raw) as Record<string, LocalCreatureMeta>) : {};
  } catch {
    return {};
  }
}

function saveMetaOverride(id: string, patch: LocalCreatureMeta) {
  try {
    const map = readMetaMap();
    map[id] = { ...(map[id] ?? {}), ...patch };
    localStorage.setItem(STORAGE_KEY_META_MAP, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function mapRowToCreature(row: SupabaseCreatureRow): Creature {
  const meta = readMetaMap()[row.id] ?? {};
  const dir: FacingDirection =
    row.facing_direction === 'left' || row.facing_direction === 'right'
      ? row.facing_direction
      : meta.facingDirection ?? 'right';
  return {
    id: row.id,
    name: row.name,
    imageUrl: row.image_url,
    movementMode: row.movement_type,
    size: row.size,
    facingDirection: dir,
    growthHours: meta.growthHours ?? 24,
    soundId: meta.soundId,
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
    const parsedList: Creature[] = parsed
      .map((c) => ({
        ...(c as Creature),
        facingDirection: (c.facingDirection === 'left' ? 'left' : 'right') as FacingDirection,
        visible: c.visible ?? true,
        isShiny: Boolean(c.isShiny),
      }))
      // Drop removed preset Pokémon (e.g. Milotic #350, Araquanid #752) cleanly for existing browsers
      .filter((c) => c.id !== 'sample-pkmn-350' && c.id !== 'sample-pkmn-752');
    // Automatically append any newly added built-in presets (e.g., Gen 2) without losing user uploads
    const existingIds = new Set(parsedList.map((c) => c.id));
    const missingPresets = createSampleCreatures().filter((p) => !existingIds.has(p.id));
    if (missingPresets.length > 0) {
      const merged = [...parsedList, ...missingPresets];
      localStorage.setItem(STORAGE_KEY_CREATURES, JSON.stringify(merged));
      return merged;
    }
    return parsedList;
  } catch {
    return createSampleCreatures();
  }
}

function writeLocalCreatures(creatures: Creature[]) {
  try {
    localStorage.setItem(STORAGE_KEY_CREATURES, JSON.stringify(creatures));
  } catch {
    // ignore
  }
}

export function loadSettings(): AquariumSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AquariumSettings>;
    const validThemes = ['dave_pixel', 'winds_waves', 'abyss', 'volcano', 'aurora', 'sakura', 'ruins', 'mangrove'];
    const theme = parsed.theme && validThemes.includes(parsed.theme) ? parsed.theme : DEFAULT_SETTINGS.theme;
    const validTimeModes: TimeMode[] = ['auto', 'day', 'sunset', 'night'];
    const timeMode: TimeMode =
      parsed.timeMode && validTimeModes.includes(parsed.timeMode)
        ? parsed.timeMode
        : DEFAULT_SETTINGS.timeMode;
    const maxVisible =
      typeof parsed.maxVisibleCreatures === 'number'
        ? Math.max(4, Math.min(70, Math.round(parsed.maxVisibleCreatures)))
        : DEFAULT_SETTINGS.maxVisibleCreatures;
    const floatingPropCount =
      typeof parsed.floatingPropCount === 'number'
        ? Math.max(0, Math.min(12, Math.round(parsed.floatingPropCount)))
        : DEFAULT_SETTINGS.floatingPropCount;
    return {
      soundEnabled: parsed.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
      timeMode,
      theme,
      orientation: parsed.orientation === 'portrait' ? 'portrait' : 'landscape',
      showCreatures: parsed.showCreatures ?? DEFAULT_SETTINGS.showCreatures,
      maxVisibleCreatures: maxVisible,
      floatingPropCount,
      powerSaveMode:
        typeof parsed.powerSaveMode === 'boolean'
          ? parsed.powerSaveMode
          : DEFAULT_SETTINGS.powerSaveMode,
      disabledGenerations: Array.isArray(parsed.disabledGenerations)
        ? parsed.disabledGenerations.filter((n): n is number => typeof n === 'number')
        : [...DEFAULT_SETTINGS.disabledGenerations],
    };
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

function broadcastRemoteChange(event: {
  type: 'added' | 'updated' | 'deleted' | 'reload';
  creature?: Creature;
  id?: string;
}) {
  if (!supabaseClient) return;
  try {
    const ch = supabaseClient.channel('aquawall-live-broadcast');
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        ch.send({ type: 'broadcast', event: 'sync', payload: event }).finally(() => {
          setTimeout(() => supabaseClient?.removeChannel(ch), 600);
        });
      }
    });
  } catch {
    // ignore
  }
}

function notifyLocalChange(event: {
  type: 'added' | 'updated' | 'deleted' | 'reload';
  creature?: Creature;
  id?: string;
}) {
  const ch = getBroadcastChannel();
  if (ch) {
    ch.postMessage(event);
    ch.close();
  }
  broadcastRemoteChange(event);
}

export async function fetchCreatures(randomizeShinies = false): Promise<Creature[]> {
  const localPresets = randomizeShinies
    ? randomizePresetShiniesOnLoad(createSampleCreatures())
    : readLocalCreatures().filter((c) => c.isSample);

  // Re-apply user's persisted generation switches as the single source of truth for preset visibility!
  const disabledGens = new Set(loadSettings().disabledGenerations);
  const applyGenPrefs = (list: Creature[]) =>
    list.map((c) => {
      if (!c.isSample || !c.dexId) return c;
      const gen =
        c.dexId <= 151 ? 1 : c.dexId <= 251 ? 2 : c.dexId <= 386 ? 3 : c.dexId <= 493 ? 4 : c.dexId <= 649 ? 5 : c.dexId <= 721 ? 6 : c.dexId <= 809 ? 7 : c.dexId <= 905 ? 8 : 9;
      return { ...c, visible: !disabledGens.has(gen) };
    });

  if (supabaseClient) {
    try {
      const { data, error } = await supabaseClient
        .from('creatures')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) throw error;
      const remoteRows = ((data ?? []) as SupabaseCreatureRow[]).map(mapRowToCreature);
      const remoteUploads = remoteRows.filter((r) => !r.isSample);
      const remotePresets = remoteRows.filter((r) => r.isSample);

      const basePresets = remotePresets.length > 0 ? remotePresets : localPresets;
      return applyGenPrefs([...basePresets, ...remoteUploads]);
    } catch {
      const fallback = readLocalCreatures();
      return applyGenPrefs(randomizeShinies ? randomizePresetShiniesOnLoad(fallback) : fallback);
    }
  }

  const localList = readLocalCreatures();
  return applyGenPrefs(randomizeShinies ? randomizePresetShiniesOnLoad(localList) : localList);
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

export interface AddCreatureResult {
  creature: Creature;
  syncedToCloud: boolean;
  cloudError?: string;
}

export async function addCreature(input: {
  name: string;
  imageDataUrl: string;
  movementMode: MovementMode;
  size: CreatureSize;
  facingDirection: FacingDirection;
  growthHours: GrowthCurveHours;
  soundId?: string;
}): Promise<AddCreatureResult> {
  const trimmedName = input.name.trim().slice(0, 12) || '深海小夥伴';
  let cloudError: string | undefined;

  if (supabaseClient) {
    try {
      const id = crypto.randomUUID();
      let imageUrl = input.imageDataUrl;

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
        } else {
          console.warn('[AquaWall Storage upload warning]', uploadError);
          cloudError = `圖片儲存失敗: ${uploadError.message}`;
        }
      }

      saveMetaOverride(id, {
        facingDirection: input.facingDirection,
        growthHours: input.growthHours,
        soundId: input.soundId,
      });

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
      const created: Creature = {
        ...mapRowToCreature(insertRes.data as SupabaseCreatureRow),
        facingDirection: input.facingDirection,
        growthHours: input.growthHours,
        soundId: input.soundId,
      };
      notifyLocalChange({ type: 'added', creature: created });
      return { creature: created, syncedToCloud: true };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : String(err);
      console.error('[AquaWall Supabase insert failed]', err);
      cloudError = msg;
    }
  }

  const created: Creature = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: trimmedName,
    imageUrl: input.imageDataUrl,
    movementMode: input.movementMode,
    size: input.size,
    facingDirection: input.facingDirection,
    growthHours: input.growthHours,
    soundId: input.soundId,
    visible: true,
    createdAt: new Date().toISOString(),
  };

  saveMetaOverride(created.id, {
    facingDirection: created.facingDirection,
    growthHours: created.growthHours,
    soundId: created.soundId,
  });
  const current = readLocalCreatures();
  writeLocalCreatures([...current, created]);
  notifyLocalChange({ type: 'added', creature: created });
  return {
    creature: created,
    syncedToCloud: false,
    cloudError: supabaseClient ? cloudError ?? '未知的雲端寫入錯誤' : '尚未設定 Supabase 連線',
  };
}

export async function updateCreature(
  id: string,
  patch: {
    name?: string;
    movementMode?: MovementMode;
    size?: CreatureSize;
    facingDirection?: FacingDirection;
    growthHours?: GrowthCurveHours;
    isShiny?: boolean;
    visible?: boolean;
  }
): Promise<void> {
  if (patch.facingDirection || patch.growthHours) {
    saveMetaOverride(id, {
      ...(patch.facingDirection ? { facingDirection: patch.facingDirection } : {}),
      ...(patch.growthHours ? { growthHours: patch.growthHours } : {}),
    });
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
      ...(patch.growthHours !== undefined ? { growthHours: patch.growthHours } : {}),
      ...(patch.isShiny !== undefined ? { isShiny: patch.isShiny } : {}),
      ...(patch.visible !== undefined ? { visible: patch.visible } : {}),
    };
  });
  writeLocalCreatures(updated);
  notifyLocalChange({ type: 'reload' });
}

export async function toggleCreatureVisibility(id: string, visible: boolean): Promise<void> {
  await updateCreature(id, { visible });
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

  const storageHandler = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY_CREATURES) callbacks.onReload();
  };
  window.addEventListener('storage', storageHandler);
  cleanups.push(() => window.removeEventListener('storage', storageHandler));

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

    // Redundant cross-device Broadcast channel (works even if Postgres replication isn't enabled!)
    const bcast = supabaseClient
      .channel('aquawall-live-broadcast')
      .on('broadcast', { event: 'sync' }, (payload) => {
        const msg = payload.payload as {
          type: 'added' | 'updated' | 'deleted' | 'reload';
          creature?: Creature;
          id?: string;
        };
        if (msg.type === 'added' && msg.creature) callbacks.onAdd(msg.creature);
        else if (msg.type === 'updated' && msg.creature) callbacks.onUpdate(msg.creature);
        else if (msg.type === 'deleted' && msg.id) callbacks.onDelete(msg.id);
        else if (msg.type === 'reload') callbacks.onReload();
      })
      .subscribe();

    cleanups.push(() => {
      supabaseClient?.removeChannel(sub);
      supabaseClient?.removeChannel(bcast);
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
