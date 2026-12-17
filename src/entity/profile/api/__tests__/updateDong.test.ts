import { http, HttpResponse } from 'msw';
import { instance } from '~/shared/lib/axios';
import { server } from '~/mocks/server';
import { updateDong } from '../updateDong';
import { BASE } from '~/mocks/constants';
import { expectAppError } from '~/test-utils/expectAppError';

beforeAll(() => {
  instance.defaults.baseURL = BASE;
});

describe('updateDong', () => {
  it('PATCH /member/dong로 dongName을 보낸다', async () => {
    const received = jest.fn();
    server.use(
      http.patch(`${BASE}/member/dong`, async ({ request }) => {
        received(await request.json());
        return new HttpResponse(null, { status: 204 });
      })
    );

    await expect(updateDong({ dongName: '수완동' })).resolves.toBeUndefined();
    expect(received).toHaveBeenCalledWith({ dongName: '수완동' });
  });

  it('4xx는 서버 메시지로 바꾸되 상태 코드를 유지한 AxiosError로 던진다', async () => {
    server.use(
      http.patch(`${BASE}/member/dong`, () =>
        HttpResponse.json({ message: '존재하지 않는 동입니다.' }, { status: 404 })
      )
    );

    await expectAppError(
      updateDong({ dongName: '없는동' as never }),
      404,
      '존재하지 않는 동입니다.'
    );
  });

  it('네트워크 오류는 에러를 던진다', async () => {
    server.use(http.patch(`${BASE}/member/dong`, () => HttpResponse.error()));

    await expect(updateDong({ dongName: '신창동' })).rejects.toThrow();
  });
});
