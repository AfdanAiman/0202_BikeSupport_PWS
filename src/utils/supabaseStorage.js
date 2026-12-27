const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const BUCKET_NAME = process.env.SUPABASE_BUCKET || 'bikesupport-uploads';

function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Konfigurasi SUPABASE_URL atau SUPABASE_SECRET_KEY belum diatur di environment.');
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
  });
}

async function uploadImageToSupabase(file, folder = 'general') {
  const supabase = getSupabaseClient();
  const ext = path.extname(file.originalname).toLowerCase();
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  const objectPath = `${folder}/img-${uniqueSuffix}${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(objectPath, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (error) {
    const uploadErr = new Error(`Gagal mengunggah gambar ke Supabase Storage: ${error.message}`);
    uploadErr.status = 500;
    throw uploadErr;
  }

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(objectPath);
  return data.publicUrl;
}

async function deleteImageFromSupabase(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') {
    return;
  }

  const publicMarker = `/storage/v1/object/public/${BUCKET_NAME}/`;
  const markerIndex = imageUrl.indexOf(publicMarker);
  if (markerIndex === -1) {
    return;
  }

  const objectPath = decodeURIComponent(
    imageUrl.slice(markerIndex + publicMarker.length).split('?')[0]
  );

  if (!objectPath) {
    return;
  }

  try {
    const supabase = getSupabaseClient();
    const { error } = await supabase.storage.from(BUCKET_NAME).remove([objectPath]);
    if (error) {
      console.error('[STORAGE CLEANUP ERROR]', error.message);
    }
  } catch (err) {
    console.error('[STORAGE CLEANUP ERROR]', err.message);
  }
}

module.exports = {
  uploadImageToSupabase,
  deleteImageFromSupabase,
};