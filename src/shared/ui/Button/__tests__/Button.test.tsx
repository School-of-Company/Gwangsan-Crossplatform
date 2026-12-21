import { render, fireEvent } from '@testing-library/react-native';
import { TouchableOpacity } from 'react-native';
import { Button } from '../index';
import { getByType } from '~/test-utils';

describe('Button', () => {
  it('children 텍스트를 렌더링한다', async () => {
    const { getByText } = await render(<Button>확인</Button>);
    expect(getByText('확인')).toBeTruthy();
  });

  it('onPress 콜백을 호출한다', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<Button onPress={onPress}>확인</Button>);
    await fireEvent.press(getByText('확인'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('disabled 상태에서 버튼이 비활성화된다', async () => {
    await render(<Button disabled>확인</Button>);
    expect(getByType(TouchableOpacity).props.disabled).toBe(true);
  });

  it('press in/out 시 전달된 onPressIn/onPressOut 콜백을 호출한다', async () => {
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const { getByText } = await render(
      <Button onPressIn={onPressIn} onPressOut={onPressOut}>
        확인
      </Button>
    );

    await fireEvent(getByText('확인'), 'pressIn');
    await fireEvent(getByText('확인'), 'pressOut');

    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
  });

  it('onPressIn/onPressOut이 전달되지 않아도 에러 없이 press in/out을 처리한다', async () => {
    const { getByText } = await render(<Button>확인</Button>);

    await fireEvent(getByText('확인'), 'pressIn');
    await fireEvent(getByText('확인'), 'pressOut');
  });

  it('스냅샷 - primary variant (기본값)', async () => {
    const { toJSON } = await render(<Button>확인</Button>);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - secondary variant', async () => {
    const { toJSON } = await render(<Button variant="secondary">확인</Button>);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - error variant', async () => {
    const { toJSON } = await render(<Button variant="error">확인</Button>);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - neutral variant', async () => {
    const { toJSON } = await render(<Button variant="neutral">확인</Button>);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - disabled 상태', async () => {
    const { toJSON } = await render(<Button disabled>확인</Button>);
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - disabled + secondary variant', async () => {
    const { toJSON } = await render(
      <Button disabled variant="secondary">
        확인
      </Button>
    );
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - disabled + neutral variant', async () => {
    const { toJSON } = await render(
      <Button disabled variant="neutral">
        확인
      </Button>
    );
    expect(toJSON()).toMatchSnapshot();
  });

  it('스냅샷 - disabled + error variant', async () => {
    const { toJSON } = await render(
      <Button disabled variant="error">
        확인
      </Button>
    );
    expect(toJSON()).toMatchSnapshot();
  });
});
