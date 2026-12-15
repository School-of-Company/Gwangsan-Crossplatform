import { saveImageToLibrary } from '../saveImageToLibrary';
import { logger } from '../logger';

const mockRequestPermissions = jest.fn();
const mockAssetCreate = jest.fn();
const mockDownload = jest.fn();
const mockDelete = jest.fn();

jest.mock('expo-media-library', () => ({
  requestPermissionsAsync: (...args: unknown[]) => mockRequestPermissions(...args),
  Asset: { create: (...args: unknown[]) => mockAssetCreate(...args) },
}));

jest.mock('expo-file-system', () => {
  class File {
    uri: string;
    constructor(_dir: unknown, name: string) {
      this.uri = `file:///cache/${name}`;
    }
    delete() {
      mockDelete();
    }
    static downloadFileAsync = (...args: unknown[]) => mockDownload(...args);
  }
  return { File, Paths: { cache: 'cache' } };
});

jest.mock('../logger', () => ({ logger: { error: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  mockRequestPermissions.mockResolvedValue({ granted: true });
  mockAssetCreate.mockResolvedValue({});
  mockDownload.mockResolvedValue(undefined);
});

describe('saveImageToLibrary', () => {
  it('원격 사진은 캐시로 내려받아 사진첩에 저장하고 임시 파일을 지운다', async () => {
    const result = await saveImageToLibrary('https://example.com/a.png?x=1');

    expect(result).toBe('saved');
    expect(mockRequestPermissions).toHaveBeenCalledWith(true, ['photo']);
    expect(mockDownload).toHaveBeenCalledWith(
      'https://example.com/a.png?x=1',
      expect.objectContaining({ uri: expect.stringMatching(/gwangsan-\d+\.png$/) })
    );
    expect(mockAssetCreate).toHaveBeenCalledWith(expect.stringMatching(/gwangsan-\d+\.png$/));
    expect(mockDelete).toHaveBeenCalled();
  });

  it('확장자를 알 수 없으면 jpg로 저장한다', async () => {
    await saveImageToLibrary('https://example.com/image');

    expect(mockAssetCreate).toHaveBeenCalledWith(expect.stringMatching(/\.jpg$/));
  });

  it('이미 로컬 파일이면 내려받지 않고 바로 저장한다', async () => {
    const result = await saveImageToLibrary('file:///photos/a.jpg');

    expect(result).toBe('saved');
    expect(mockDownload).not.toHaveBeenCalled();
    expect(mockAssetCreate).toHaveBeenCalledWith('file:///photos/a.jpg');
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('권한이 거부되면 denied를 돌려주고 저장하지 않는다', async () => {
    mockRequestPermissions.mockResolvedValue({ granted: false });

    const result = await saveImageToLibrary('https://example.com/a.png');

    expect(result).toBe('denied');
    expect(mockDownload).not.toHaveBeenCalled();
    expect(mockAssetCreate).not.toHaveBeenCalled();
  });

  it('내려받기에 실패하면 failed를 돌려주고 로그를 남긴다', async () => {
    mockDownload.mockRejectedValue(new Error('network'));

    const result = await saveImageToLibrary('https://example.com/a.png');

    expect(result).toBe('failed');
    expect(logger.error).toHaveBeenCalledWith('사진 저장 실패', expect.any(Error));
    expect(mockAssetCreate).not.toHaveBeenCalled();
    expect(mockDelete).toHaveBeenCalled();
  });

  it('임시 파일 삭제가 실패해도 저장 결과는 그대로다', async () => {
    mockDelete.mockImplementation(() => {
      throw new Error('delete failed');
    });

    const result = await saveImageToLibrary('https://example.com/a.png');

    expect(result).toBe('saved');
  });
});
