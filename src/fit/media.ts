import * as ImagePicker from 'expo-image-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { uid } from './model';

export async function pickPhoto(camera: boolean, sendable = false) {
  if (camera && Platform.OS !== 'web') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('permission');
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'], quality: sendable ? 0.45 : 0.8, base64: sendable || Platform.OS === 'web', exif: false,
  };
  const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return result.canceled ? undefined : result.assets[0];
}

function photoFolder(id: string) {
  return new Directory(Paths.document, 'fitvision-photos', encodeURIComponent(id));
}

export function storePhoto(id: string, asset: Pick<ImagePicker.ImagePickerAsset, 'uri' | 'base64' | 'mimeType'>) {
  if (Platform.OS === 'web') {
    if (!asset.base64 || asset.base64.length > 850_000) throw new Error('photo size');
    return `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`;
  }
  const directory = photoFolder(id);
  directory.create({ intermediates: true, idempotent: true });
  const original = new File(asset.uri);
  const saved = new File(directory, `${uid()}${original.extension || '.jpg'}`);
  original.copy(saved);
  return saved.uri;
}

export function deletePhoto(uri: string) {
  if (Platform.OS === 'web') return;
  const photo = new File(uri);
  if (photo.exists) photo.delete();
}

export async function deletePhotoFolder(id: string) {
  if (Platform.OS === 'web') return;
  const directory = photoFolder(id);
  if (directory.exists) directory.delete();
}
