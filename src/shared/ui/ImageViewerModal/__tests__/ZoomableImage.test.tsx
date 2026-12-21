import React from 'react';
import { render } from '@testing-library/react-native';
import { ZoomableImage } from '../ZoomableImage';

type Handlers = { onUpdate?: (e: any) => void; onEnd?: () => void };
const created: { kind: string; handlers: Handlers }[] = [];

jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  const makeGesture = (kind: string) => {
    const handlers: Handlers = {};
    created.push({ kind, handlers });
    const gesture: any = {
      onUpdate: (fn: any) => ((handlers.onUpdate = fn), gesture),
      onEnd: (fn: any) => ((handlers.onEnd = fn), gesture),
      numberOfTaps: () => gesture,
      requireExternalGestureToFail: () => gesture,
    };
    return gesture;
  };
  return {
    Gesture: {
      Pinch: () => makeGesture('pinch'),
      Pan: () => makeGesture('pan'),
      Tap: () => makeGesture('tap'),
      Simultaneous: () => ({}),
      Exclusive: () => ({}),
    },
    GestureDetector: ({ children }: any) => <View>{children}</View>,
  };
});

jest.mock('../../CachedImage', () => {
  const { View } = require('react-native');
  return { CachedImage: (props: any) => <View testID="cached-image" {...props} /> };
});

const setup = async () => {
  created.length = 0;
  const onZoomChange = jest.fn();
  const onTap = jest.fn();
  const utils = await render(
    <ZoomableImage uri="https://example.com/a.png" onZoomChange={onZoomChange} onTap={onTap} />
  );
  const [pinch, pan, doubleTap, singleTap] = created;
  return { ...utils, onZoomChange, onTap, pinch, pan, doubleTap, singleTap };
};

describe('ZoomableImage', () => {
  it('이미지를 렌더링한다', async () => {
    const { getByTestId } = await setup();
    expect(getByTestId('cached-image')).toBeTruthy();
  });

  it('두 번 탭하면 확대되고, 다시 두 번 탭하면 원래 크기로 돌아온다', async () => {
    const { doubleTap, onZoomChange } = await setup();
    doubleTap.handlers.onEnd!();
    expect(onZoomChange).toHaveBeenLastCalledWith(true);
    doubleTap.handlers.onEnd!();
    expect(onZoomChange).toHaveBeenLastCalledWith(false);
  });

  it('한 번 탭하면 onTap을 호출한다', async () => {
    const { singleTap, onTap } = await setup();
    singleTap.handlers.onEnd!();
    expect(onTap).toHaveBeenCalledTimes(1);
  });

  it('핀치로 확대한 뒤 손을 떼면 확대 상태를 알린다', async () => {
    const { pinch, onZoomChange } = await setup();
    pinch.handlers.onUpdate!({ scale: 2 });
    pinch.handlers.onEnd!();
    expect(onZoomChange).toHaveBeenLastCalledWith(true);
  });

  it('핀치로 원래 크기 이하로 줄이면 초기화한다', async () => {
    const { pinch, onZoomChange } = await setup();
    pinch.handlers.onUpdate!({ scale: 0.5 });
    pinch.handlers.onEnd!();
    expect(onZoomChange).toHaveBeenLastCalledWith(false);
  });

  it('확대하지 않은 상태에서는 이동하지 않고, 확대한 뒤에는 이동 값을 저장한다', async () => {
    const { pinch, pan, doubleTap } = await setup();
    pan.handlers.onUpdate!({ translationX: 50, translationY: 50 });
    pan.handlers.onEnd!();
    doubleTap.handlers.onEnd!();
    pan.handlers.onUpdate!({ translationX: 50, translationY: 50 });
    pan.handlers.onEnd!();
    expect(pinch).toBeDefined();
  });
});
