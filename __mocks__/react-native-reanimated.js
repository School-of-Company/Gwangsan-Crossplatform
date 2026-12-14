const noop = () => {};
const identity = (v) => v;

const Easing = {
  linear: identity,
  ease: identity,
  quad: identity,
  cubic: identity,
  bezier: () => identity,
  in: (fn) => fn,
  out: (fn) => fn,
  inOut: (fn) => fn,
};

function createAnimationBuilderMock() {
  const builder = {};
  [
    'duration',
    'easing',
    'delay',
    'springify',
    'damping',
    'mass',
    'stiffness',
    'withInitialValues',
    'withCallback',
    'reduceMotion',
  ].forEach((method) => {
    builder[method] = () => builder;
  });
  return builder;
}

const ReduceMotion = {
  System: 'system',
  Always: 'always',
  Never: 'never',
};

const Animated = {
  Easing,
  ReduceMotion,
  Value: () => ({ value: 0 }),
  SharedValue: noop,
  useSharedValue: (v) => ({ value: v }),
  useAnimatedStyle: () => ({}),
  useAnimatedScrollHandler: () => ({}),
  useAnimatedRef: () => ({ current: null }),
  useAnimatedReaction: noop,
  scrollTo: noop,
  withTiming: identity,
  withSpring: identity,
  withDelay: (_, v) => v,
  withSequence: identity,
  withRepeat: identity,
  cancelAnimation: noop,
  runOnJS: (fn) => fn,
  runOnUI: (fn) => fn,
  interpolate: identity,
  Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },
  FadeIn: createAnimationBuilderMock(),
  FadeOut: createAnimationBuilderMock(),
  FadeInDown: createAnimationBuilderMock(),
  FadeInUp: createAnimationBuilderMock(),
  FadeOutUp: createAnimationBuilderMock(),
  FadeInRight: createAnimationBuilderMock(),
  FadeInLeft: createAnimationBuilderMock(),
  SlideInRight: createAnimationBuilderMock(),
  SlideInLeft: createAnimationBuilderMock(),
  SlideOutLeft: createAnimationBuilderMock(),
  LinearTransition: createAnimationBuilderMock(),
  View: 'Animated.View',
  ScrollView: 'Animated.ScrollView',
  FlatList: 'Animated.FlatList',
  Image: 'Animated.Image',
  Text: 'Animated.Text',
  createAnimatedComponent: (Component) => Component,
};

module.exports = {
  ...Animated,
  default: Animated,
  createAnimatedComponent: (Component) => Component,
};
