import { screen } from '@testing-library/react-native';
import type { TestInstance } from 'test-renderer';

// RNTL v14(Test Renderer)에는 컴포넌트 타입·props로 찾는 UNSAFE_*ByType/Props가 없다.
// 테스트가 검증하는 값(TouchableOpacity의 disabled, FlatList의 renderItem 등)은 host가 아닌
// 컴포넌트 props에 있으므로, fiber 트리에서 컴포넌트를 찾아 첫 host 요소에 그 컴포넌트의 props를 얹어 돌려준다.
// 돌려준 요소는 host 요소처럼 fireEvent에 그대로 넘길 수 있다.

type Fiber = {
  type: unknown;
  elementType: unknown;
  tag: number;
  memoizedProps: Record<string, unknown> | null;
  child: Fiber | null;
  sibling: Fiber | null;
  return: Fiber | null;
  alternate: Fiber | null;
  stateNode: { current?: Fiber } | null;
};

const HOST_ROOT = 3;

const fiberOf = (instance: TestInstance) => instance.unstable_fiber as unknown as Fiber | null;

const currentRootFiber = (): Fiber | null => {
  const [first] = screen.container.queryAll(() => true);
  let fiber = first ? fiberOf(first) : null;
  while (fiber?.return) fiber = fiber.return;
  return fiber?.tag === HOST_ROOT ? (fiber.stateNode?.current ?? fiber) : null;
};

const isSameFiber = (a: Fiber, b: Fiber | null) => !!b && (a === b || a.alternate === b);

const walk = (fiber: Fiber | null, visit: (fiber: Fiber) => boolean) => {
  for (let node = fiber; node; node = node.sibling) {
    if (visit(node)) walk(node.child, visit);
  }
};

const hostInstances = () => {
  const map = new Map<Fiber, TestInstance>();
  for (const instance of screen.container.queryAll(() => true)) {
    const fiber = fiberOf(instance);
    if (!fiber) continue;
    map.set(fiber, instance);
    if (fiber.alternate) map.set(fiber.alternate, instance);
  }
  return map;
};

const firstHost = (fiber: Fiber, hosts: Map<Fiber, TestInstance>): TestInstance | null => {
  let found: TestInstance | null = null;
  walk(fiber.child, (node) => {
    if (found) return false;
    const host = hosts.get(node);
    if (host) {
      found = host;
      return false;
    }
    return true;
  });
  return found;
};

const withProps = (fiber: Fiber, hosts: Map<Fiber, TestInstance>): TestInstance => {
  const props = fiber.memoizedProps ?? {};
  const host = hosts.get(fiber) ?? firstHost(fiber, hosts);
  if (!host)
    return { type: fiber.type, props, parent: null, children: [] } as unknown as TestInstance;
  return new Proxy(host, {
    get(target, key) {
      if (key === 'props') return props;
      const value = Reflect.get(target, key, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
};

// react-test-renderer와 같이 단수 조회는 일치한 노드 안쪽을 더 찾지 않고(deep: false), 복수 조회는 모두 찾는다
const findFibers = (
  match: (fiber: Fiber) => boolean,
  root: TestInstance | undefined,
  deep: boolean
) => {
  const rootFiber = currentRootFiber();
  const scope = root && root !== screen.container ? fiberOf(root) : null;
  const found: Fiber[] = [];
  const visit = (inScope: boolean) => (fiber: Fiber) => {
    const nowInScope = inScope || !scope || isSameFiber(fiber, scope);
    if (nowInScope && fiber !== rootFiber && !isSameFiber(fiber, scope) && match(fiber)) {
      found.push(fiber);
      if (!deep) return false;
    }
    walk(fiber.child, visit(nowInScope));
    return false;
  };
  walk(rootFiber, visit(false));
  const hosts = hostInstances();
  return found.map((fiber) => withProps(fiber, hosts));
};

const isType = (component: unknown) => (fiber: Fiber) =>
  fiber.type === component || fiber.elementType === component;

const hasProps = (props: Record<string, unknown>) => (fiber: Fiber) =>
  !!fiber.memoizedProps &&
  Object.entries(props).every(([key, value]) => fiber.memoizedProps?.[key] === value);

const expectOne = (found: TestInstance[], what: string) => {
  if (found.length !== 1) throw new Error(`${what}와 일치하는 요소가 ${found.length}개입니다.`);
  return found[0];
};

export const queryAllByType = (component: unknown, root?: TestInstance) =>
  findFibers(isType(component), root, true);

export const getAllByType = (component: unknown, root?: TestInstance) => {
  const found = queryAllByType(component, root);
  if (found.length === 0) throw new Error('타입과 일치하는 요소가 없습니다.');
  return found;
};

export const queryByType = (component: unknown, root?: TestInstance) => {
  const found = findFibers(isType(component), root, false);
  if (found.length > 1) throw new Error(`타입과 일치하는 요소가 ${found.length}개입니다.`);
  return found[0] ?? null;
};

export const getByType = (component: unknown, root?: TestInstance) =>
  expectOne(findFibers(isType(component), root, false), '타입');

export const queryAllByProps = (props: Record<string, unknown>, root?: TestInstance) =>
  findFibers(hasProps(props), root, true);

export const getByProps = (props: Record<string, unknown>, root?: TestInstance) =>
  expectOne(findFibers(hasProps(props), root, false), 'props');

// fireEvent.press는 핸들러가 돌려준 Promise가 끝날 때까지 기다린다. 처리 중 재탭(같은 프레임의 연타)을
// 검증하려면 기다리지 않고 핸들러를 직접 불러야 하므로, 요소에서 가장 가까운 onPress를 꺼낸다.
export const getPressHandler = (instance: TestInstance) => {
  for (let fiber = fiberOf(instance); fiber; fiber = fiber.return) {
    const onPress = fiber.memoizedProps?.onPress;
    if (typeof onPress === 'function') return () => void onPress();
  }
  throw new Error('onPress 핸들러를 가진 요소가 없습니다.');
};

// 요소를 감싼 가장 가까운 컴포넌트(예: 텍스트를 감싼 TouchableOpacity)를 찾는다
export const getClosestByType = (instance: TestInstance, component: unknown) => {
  for (let fiber = fiberOf(instance); fiber; fiber = fiber.return) {
    if (isType(component)(fiber)) return withProps(fiber, hostInstances());
  }
  throw new Error('요소를 감싼 컴포넌트가 없습니다.');
};
