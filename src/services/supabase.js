import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

/**
 * Load all saved tea estates from Supabase, ordered by creation time.
 */
export async function fetchEstatesFromSupabase() {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('estates')
    .select('id, name, region, latitude, longitude, elevation')
    .order('created_at', { ascending: true });

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Save a newly added estate to Supabase.
 */
export async function insertEstateToSupabase(estate) {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('estates')
    .insert({
      id: estate.id,
      name: estate.name,
      region: estate.region,
      latitude: estate.latitude,
      longitude: estate.longitude,
      elevation: estate.elevation || null,
    })
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Update an existing estate in Supabase.
 */
export async function updateEstateInSupabase(estate) {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('estates')
    .update({
      name: estate.name,
      region: estate.region,
      latitude: estate.latitude,
      longitude: estate.longitude,
      elevation: estate.elevation || null,
    })
    .eq('id', estate.id)
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
}

/**
 * Delete an estate from Supabase by id.
 */
export async function deleteEstateFromSupabase(id) {
  if (!supabase) return null;

  const { error } = await supabase
    .from('estates')
    .delete()
    .eq('id', id);

  if (error) {
    throw error;
  }

  return true;
}
