import { File, Paths } from 'expo-file-system';
import { logger } from './logger';

export type SaveImageResult = 'saved' | 'denied' | 'failed';

const getExtension = (uri: string) => {
  const match = /\.(jpe?g|png|gif|webp|heic)(?:\?|#|$)/i.exec(uri);
  return match ? match[1].toLowerCase() : 'jpg';
};

// 사진첩에는 로컬 파일만 저장할 수 있어서 원격 사진은 캐시로 내려받은 뒤 저장하고 지운다.
// 네이티브 모듈은 호출 시점에 불러와, 모듈이 없는 빌드에서도 채팅 화면 자체는 열리게 한다.
export async function saveImageToLibrary(uri: string): Promise<SaveImageResult> {
  let tempFile: File | null = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const MediaLibrary: typeof import('expo-media-library') = require('expo-media-library');
    const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
    if (!permission.granted) return 'denied';

    let localUri = uri;
    if (!/^file:\/\//.test(uri)) {
      tempFile = new File(Paths.cache, `gwangsan-${Date.now()}.${getExtension(uri)}`);
      await File.downloadFileAsync(uri, tempFile);
      localUri = tempFile.uri;
    }

    await MediaLibrary.Asset.create(localUri);
    return 'saved';
  } catch (error) {
    logger.error('사진 저장 실패', error);
    return 'failed';
  } finally {
    try {
      tempFile?.delete();
    } catch {
      // 캐시 파일 정리 실패는 저장 결과와 무관하다
    }
  }
}
