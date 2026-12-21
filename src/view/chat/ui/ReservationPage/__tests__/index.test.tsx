import React from 'react';
import { fireEvent, waitFor, act } from '@testing-library/react-native';
import { renderWithProviders as render, getPressHandler } from '~/test-utils';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useChatRoomData } from '~/entity/chat/model/useChatRoomData';
import { useChatOtherUser } from '~/entity/chat/model/useChatOtherUser';
import { useTradeHandlers } from '~/widget/chat/model/useTradeHandlers';
import { useReservationLocationStore } from '~/shared/store/useReservationLocationStore';
import { logger } from '~/shared/lib/logger';
import ReservationPage from '../index';

// "오늘"에 의존하는 날짜 계산이 실행일에 따라 흔들리지 않도록 시각만 고정한다.
// 타이머는 건드리지 않아 waitFor 등은 실제 시간으로 동작한다.
jest.useFakeTimers({
  now: new Date(2026, 10, 15, 12, 0, 0),
  doNotFake: [
    'setTimeout',
    'clearTimeout',
    'setInterval',
    'clearInterval',
    'setImmediate',
    'clearImmediate',
    'nextTick',
    'queueMicrotask',
    'requestAnimationFrame',
    'cancelAnimationFrame',
    'requestIdleCallback',
    'cancelIdleCallback',
    'performance',
    'hrtime',
  ],
});
afterAll(() => jest.useRealTimers());

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: jest.fn(() => ({ top: 0, bottom: 0, left: 0, right: 0 })),
}));

jest.mock('~/shared/lib/logger', () => ({
  logger: { error: jest.fn() },
}));

jest.mock('~/entity/chat/model/useChatRoomData', () => ({
  useChatRoomData: jest.fn(),
}));

jest.mock('~/entity/chat/model/useChatOtherUser', () => ({
  useChatOtherUser: jest.fn(),
}));

jest.mock('~/widget/chat/model/useTradeHandlers', () => ({
  useTradeHandlers: jest.fn(),
}));

jest.mock('~/shared/store/useReservationLocationStore', () => ({
  useReservationLocationStore: jest.fn(),
}));

// ReservationCalendarSheet / ReservationTimeSheet are covered by their own unit tests —
// stub them here so this file only exercises ReservationPage's own logic.
jest.mock('~/view/chat/ui/ReservationCalendarSheet', () => ({
  ReservationCalendarSheet: ({ isVisible, onClose, onSelect }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    const today = new Date();
    const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    // 실행 시점의 "오늘"과 겹치지 않도록 항상 오늘로부터 5일 뒤 날짜를 사용한다.
    const notToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5);
    const notTodayValue = `${notToday.getFullYear()}-${String(notToday.getMonth() + 1).padStart(2, '0')}-${String(notToday.getDate()).padStart(2, '0')}`;
    return (
      <View testID="calendar-sheet">
        <Text testID="calendar-sheet-visible">{String(isVisible)}</Text>
        <TouchableOpacity testID="calendar-sheet-select" onPress={() => onSelect(notTodayValue)}>
          <Text>select-date</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="calendar-sheet-select-today" onPress={() => onSelect(todayValue)}>
          <Text>select-today</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="calendar-sheet-close" onPress={onClose}>
          <Text>close</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

jest.mock('~/view/chat/ui/ReservationTimeSheet', () => ({
  ReservationTimeSheet: ({ isVisible, onClose, onSelect }: any) => {
    const { View, Text, TouchableOpacity } = require('react-native');
    return (
      <View testID="time-sheet">
        <Text testID="time-sheet-visible">{String(isVisible)}</Text>
        <TouchableOpacity testID="time-sheet-select" onPress={() => onSelect('14:30')}>
          <Text>select-time</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="time-sheet-close" onPress={onClose}>
          <Text>close</Text>
        </TouchableOpacity>
      </View>
    );
  },
}));

const mockUseLocalSearchParams = useLocalSearchParams as jest.Mock;
const mockUseRouter = useRouter as jest.Mock;
const mockUseChatRoomData = useChatRoomData as jest.Mock;
const mockUseChatOtherUser = useChatOtherUser as jest.Mock;
const mockUseTradeHandlers = useTradeHandlers as jest.Mock;
const mockUseReservationLocationStore = useReservationLocationStore as unknown as jest.Mock;
const mockStore = (state: unknown) =>
  mockUseReservationLocationStore.mockImplementation((selector: (s: unknown) => unknown) =>
    selector(state)
  );
const mockLoggerError = logger.error as jest.Mock;

// calendar-sheet-select 목이 고르는 "오늘이 아닌 날짜"(오늘 + 5일)와 동일한 계산으로
// 기대값을 만든다. 특정 날짜를 하드코딩하면 실제 실행일이 그 날짜와 겹치는 순간 깨진다.
const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];
const notTodayDate = (() => {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5);
})();
const pad2 = (value: number) => String(value).padStart(2, '0');
const NOT_TODAY_DATE_LABEL = `${notTodayDate.getMonth() + 1}월 ${notTodayDate.getDate()}일 (${WEEKDAY_LABELS[notTodayDate.getDay()]})`;
const NOT_TODAY_SCHEDULED_AT = `${notTodayDate.getFullYear()}-${pad2(notTodayDate.getMonth() + 1)}-${pad2(notTodayDate.getDate())}T14:30:00`;

const mockRouterPush = jest.fn();
const mockRouterBack = jest.fn();
const mockHandleReservation = jest.fn();
const mockResetLocation = jest.fn();

const makeLocationStoreReturn = (overrides = {}) => ({
  latitude: null,
  longitude: null,
  address: '',
  placeName: '',
  reset: mockResetLocation,
  ...overrides,
});

// Header's title ("예약하기") and the confirm Button's label share the same text
// while enabled, so `getByText('예약하기')` is ambiguous — press the one that's
// actually wired to an onPress handler (the confirm button).
const findReserveButton = (getAllByText: (text: string) => any[]) =>
  getAllByText('예약하기').find((node) => {
    let current = node.parent;
    while (current) {
      if (typeof current.props?.onClick === 'function') return true;
      current = current.parent;
    }
    return false;
  });

const pressReserveButton = async (getAllByText: (text: string) => any[]) => {
  await fireEvent.press(findReserveButton(getAllByText));
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUseLocalSearchParams.mockReturnValue({ id: '10' });
  mockUseRouter.mockReturnValue({ push: mockRouterPush, back: mockRouterBack });
  mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1 } } });
  mockUseChatOtherUser.mockReturnValue({ nickname: '상대방', id: 7 });
  mockHandleReservation.mockResolvedValue(undefined);
  mockUseTradeHandlers.mockReturnValue({ handleReservation: mockHandleReservation });
  mockStore(makeLocationStoreReturn());
});

describe('ReservationPage', () => {
  it('채팅방 데이터가 아직 없으면 useTradeHandlers에 roomData: null을 전달한다', async () => {
    mockUseChatRoomData.mockReturnValue({ data: undefined });

    await render(<ReservationPage />);

    expect(mockUseTradeHandlers).toHaveBeenCalledWith(expect.objectContaining({ roomData: null }));
  });

  it('채팅방 훅을 다시 구동하지 않고 roomData의 메시지로 상대 정보만 읽는다', async () => {
    const messages = [{ messageId: 1, isMine: false, senderId: 7, senderNickname: '상대방' }];
    mockUseChatRoomData.mockReturnValue({ data: { product: { id: 1 }, messages } });

    await render(<ReservationPage />);

    expect(mockUseChatOtherUser).toHaveBeenCalledWith(10, messages);
  });

  it('상대방 닉네임이 있으면 거래 약속 문구를 표시한다', async () => {
    const { getByText } = await render(<ReservationPage />);

    expect(getByText('상대방님과의 거래 약속')).toBeTruthy();
  });

  it('상대방 닉네임이 없으면 거래 약속 문구를 표시하지 않는다', async () => {
    mockUseChatOtherUser.mockReturnValue({ nickname: '', id: 7 });

    const { queryByText } = await render(<ReservationPage />);

    expect(queryByText(/님과의 거래 약속/)).toBeNull();
  });

  it('날짜/시간이 선택되지 않았으면 안내 placeholder를 보여준다', async () => {
    const { getByText } = await render(<ReservationPage />);

    expect(getByText('날짜를 선택해주세요')).toBeTruthy();
    expect(getByText('시간을 선택해주세요')).toBeTruthy();
    expect(getByText('장소를 선택해주세요')).toBeTruthy();
  });

  it('날짜 버튼을 누르면 캘린더 시트가 열린다', async () => {
    const { getByText, getByTestId } = await render(<ReservationPage />);

    expect(getByTestId('calendar-sheet-visible').props.children).toBe('false');
    await fireEvent.press(getByText('날짜를 선택해주세요'));
    expect(getByTestId('calendar-sheet-visible').props.children).toBe('true');
  });

  it('시간 버튼을 누르면 시간 시트가 열린다', async () => {
    const { getByText, getByTestId } = await render(<ReservationPage />);

    expect(getByTestId('time-sheet-visible').props.children).toBe('false');
    await fireEvent.press(getByText('시간을 선택해주세요'));
    expect(getByTestId('time-sheet-visible').props.children).toBe('true');
  });

  it('캘린더 시트를 닫으면 다시 숨겨진다', async () => {
    const { getByText, getByTestId } = await render(<ReservationPage />);

    await fireEvent.press(getByText('날짜를 선택해주세요'));
    await fireEvent.press(getByTestId('calendar-sheet-close'));
    expect(getByTestId('calendar-sheet-visible').props.children).toBe('false');
  });

  it('시간 시트를 닫으면 다시 숨겨진다', async () => {
    const { getByText, getByTestId } = await render(<ReservationPage />);

    await fireEvent.press(getByText('시간을 선택해주세요'));
    await fireEvent.press(getByTestId('time-sheet-close'));
    expect(getByTestId('time-sheet-visible').props.children).toBe('false');
  });

  it('장소 버튼을 누르면 지도 선택 화면으로 이동한다', async () => {
    const { getByText } = await render(<ReservationPage />);

    await fireEvent.press(getByText('장소를 선택해주세요'));

    expect(mockRouterPush).toHaveBeenCalledWith('/chatting/10/reservation/map');
  });

  it('날짜를 선택하면 요일이 포함된 라벨로 표시된다 (오늘이 아닌 날짜)', async () => {
    const { getByText, getByTestId } = await render(<ReservationPage />);

    await fireEvent.press(getByText('날짜를 선택해주세요'));
    await fireEvent.press(getByTestId('calendar-sheet-select'));

    // 오늘 + 5일은 오늘일 수 없으므로 "· 오늘" 접미사가 없다
    expect(getByText(NOT_TODAY_DATE_LABEL)).toBeTruthy();
  });

  it('오늘 날짜를 선택하면 라벨에 "· 오늘"이 붙는다', async () => {
    const { getByText, getByTestId } = await render(<ReservationPage />);

    await fireEvent.press(getByText('날짜를 선택해주세요'));
    await fireEvent.press(getByTestId('calendar-sheet-select-today'));

    expect(getByText(/· 오늘$/)).toBeTruthy();
  });

  it('시간을 선택하면 시간 버튼 라벨에 반영된다', async () => {
    const { getByText, getByTestId } = await render(<ReservationPage />);

    await fireEvent.press(getByText('시간을 선택해주세요'));
    await fireEvent.press(getByTestId('time-sheet-select'));

    expect(getByText('14:30')).toBeTruthy();
  });

  it('장소가 선택되면 주소가 함께 표시된다', async () => {
    mockStore(
      makeLocationStoreReturn({
        latitude: 37.1,
        longitude: 126.9,
        address: '광산구 어딘가',
        placeName: '스타벅스',
      })
    );

    const { getByText } = await render(<ReservationPage />);

    expect(getByText('스타벅스')).toBeTruthy();
    expect(getByText('광산구 어딘가')).toBeTruthy();
  });

  it('주소 앞에 "전남광주통합특별시"가 붙어 있으면 화면에는 그 뒤부터만 보여준다', async () => {
    mockStore(
      makeLocationStoreReturn({
        latitude: 37.1,
        longitude: 126.9,
        address: '전남광주통합특별시 광산구 어딘가',
        placeName: '스타벅스',
      })
    );

    const { getByText, queryByText } = await render(<ReservationPage />);

    expect(getByText('광산구 어딘가')).toBeTruthy();
    expect(queryByText(/전남광주통합특별시/)).toBeNull();
  });

  describe('canConfirm 게이팅', () => {
    it('날짜/시간/장소가 모두 없으면 예약하기를 눌러도 handleReservation이 호출되지 않는다', async () => {
      const { getAllByText } = await render(<ReservationPage />);

      await pressReserveButton(getAllByText);

      expect(mockHandleReservation).not.toHaveBeenCalled();
    });

    it('날짜만 고르고 시간을 비우면 안내를 보여주고 호출되지 않는다', async () => {
      mockStore(
        makeLocationStoreReturn({
          latitude: 37.1,
          longitude: 126.9,
          address: '주소',
          placeName: '장소',
        })
      );
      const { getByText, getAllByText, getByTestId, queryByTestId } = await render(
        <ReservationPage />
      );
      expect(queryByTestId('reservation-schedule-incomplete')).toBeNull();

      await fireEvent.press(getByText('날짜를 선택해주세요'));
      await fireEvent.press(getByTestId('calendar-sheet-select'));

      expect(getByTestId('reservation-schedule-incomplete')).toBeTruthy();
      await pressReserveButton(getAllByText);
      expect(mockHandleReservation).not.toHaveBeenCalled();
    });

    it('날짜·시간을 지우면 다시 일시 없이 예약할 수 있다', async () => {
      mockStore(
        makeLocationStoreReturn({
          latitude: 37.1,
          longitude: 126.9,
          address: '주소',
          placeName: '장소',
        })
      );
      const { getByText, getAllByText, getByTestId, queryByTestId } = await render(
        <ReservationPage />
      );
      expect(queryByTestId('reservation-clear-schedule')).toBeNull();

      await fireEvent.press(getByText('날짜를 선택해주세요'));
      await fireEvent.press(getByTestId('calendar-sheet-select'));
      await fireEvent.press(getByTestId('reservation-clear-schedule'));

      expect(getByText('날짜를 선택해주세요')).toBeTruthy();
      expect(queryByTestId('reservation-schedule-incomplete')).toBeNull();
      await pressReserveButton(getAllByText);
      await waitFor(() =>
        expect(mockHandleReservation).toHaveBeenCalledWith(
          expect.objectContaining({ scheduledAt: undefined, placeName: '장소' })
        )
      );
    });

    it('날짜/시간만 있고 장소가 없으면 호출되지 않는다', async () => {
      const { getByText, getAllByText, getByTestId } = await render(<ReservationPage />);

      await fireEvent.press(getByText('날짜를 선택해주세요'));
      await fireEvent.press(getByTestId('calendar-sheet-select'));
      await fireEvent.press(getByText('시간을 선택해주세요'));
      await fireEvent.press(getByTestId('time-sheet-select'));

      await pressReserveButton(getAllByText);

      expect(mockHandleReservation).not.toHaveBeenCalled();
    });

    it('placeName이 공백뿐이면 장소가 있는 것으로 간주하지 않는다', async () => {
      mockStore(
        makeLocationStoreReturn({
          latitude: 37.1,
          longitude: 126.9,
          address: '주소',
          placeName: '   ',
        })
      );

      const { getByText, getAllByText, getByTestId } = await render(<ReservationPage />);

      await fireEvent.press(getByText('날짜를 선택해주세요'));
      await fireEvent.press(getByTestId('calendar-sheet-select'));
      await fireEvent.press(getByText('시간을 선택해주세요'));
      await fireEvent.press(getByTestId('time-sheet-select'));

      await pressReserveButton(getAllByText);

      expect(mockHandleReservation).not.toHaveBeenCalled();
    });
  });

  describe('handleConfirm', () => {
    const fillAllFields = async (getByText: any, getByTestId: any) => {
      await fireEvent.press(getByText('날짜를 선택해주세요'));
      await fireEvent.press(getByTestId('calendar-sheet-select'));
      await fireEvent.press(getByText('시간을 선택해주세요'));
      await fireEvent.press(getByTestId('time-sheet-select'));
    };

    beforeEach(() => {
      mockStore(
        makeLocationStoreReturn({
          latitude: 37.1234,
          longitude: 126.9876,
          address: '  광산구 어딘가  ',
          placeName: '  스타벅스  ',
        })
      );
    });

    it('예약 성공 시 handleReservation을 올바른 payload로 호출하고, 별도 메시지 전송 없이 위치 초기화/뒤로가기를 수행한다', async () => {
      const { getByText, getAllByText, getByTestId } = await render(<ReservationPage />);

      await fillAllFields(getByText, getByTestId);

      await pressReserveButton(getAllByText);

      await waitFor(() =>
        expect(mockHandleReservation).toHaveBeenCalledWith({
          scheduledAt: NOT_TODAY_SCHEDULED_AT,
          placeName: '스타벅스',
          address: '광산구 어딘가',
          latitude: 37.1234,
          longitude: 126.9876,
        })
      );

      await waitFor(() => expect(mockResetLocation).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(mockRouterBack).toHaveBeenCalledTimes(1));
    });

    it('날짜·시간 없이 장소만 있으면 scheduledAt 없이 예약한다', async () => {
      const { getAllByText } = await render(<ReservationPage />);

      await pressReserveButton(getAllByText);

      await waitFor(() =>
        expect(mockHandleReservation).toHaveBeenCalledWith({
          scheduledAt: undefined,
          placeName: '스타벅스',
          address: '광산구 어딘가',
          latitude: 37.1234,
          longitude: 126.9876,
        })
      );
      await waitFor(() => expect(mockRouterBack).toHaveBeenCalledTimes(1));
    });

    it('예약 처리 중에는 버튼에 "예약 중..." 텍스트가 표시된다', async () => {
      let resolveReservation!: () => void;
      mockHandleReservation.mockReturnValue(
        new Promise<void>((resolve) => {
          resolveReservation = resolve;
        })
      );

      const { getByText, getAllByText, getByTestId } = await render(<ReservationPage />);
      await fillAllFields(getByText, getByTestId);

      const press = getPressHandler(findReserveButton(getAllByText));
      await act(() => press());

      await waitFor(() => expect(getByText('예약 중...')).toBeTruthy());

      await act(async () => {
        resolveReservation();
        await Promise.resolve();
      });
    });

    it('예약 실패 시 에러를 로깅하고 isLoading을 초기화한다 (크래시 없음)', async () => {
      mockHandleReservation.mockRejectedValue(new Error('예약 실패'));

      const { getByText, getAllByText, getByTestId } = await render(<ReservationPage />);

      await fillAllFields(getByText, getByTestId);

      await pressReserveButton(getAllByText);

      await waitFor(() =>
        expect(mockLoggerError).toHaveBeenCalledWith(
          'handleReservationConfirm failed',
          expect.any(Error)
        )
      );

      expect(mockResetLocation).not.toHaveBeenCalled();
      expect(mockRouterBack).not.toHaveBeenCalled();

      // finally에서 isLoading이 false로 복귀 -> 버튼 텍스트("예약하기")가 헤더 타이틀과
      // 함께 다시 2곳에서 매치된다(로딩 중엔 "예약 중..."이라 1곳뿐이었음).
      await waitFor(() => expect(getAllByText('예약하기')).toHaveLength(2));
    });
  });
});
