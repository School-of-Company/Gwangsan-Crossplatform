import { render } from '@testing-library/react-native';
import Light from '../index';

describe('Light', () => {
  it('밝기 제목을 렌더링한다', async () => {
    const { getByText } = await render(<Light lightLevel={50} />);

    expect(getByText('밝기')).toBeTruthy();
  });

  it('lightLevel에 따른 단계를 계산해 표시한다 (50 -> 5단계)', async () => {
    const { getByText } = await render(<Light lightLevel={50} />);

    expect(getByText('5단계')).toBeTruthy();
  });

  it('lightLevel이 1이면 1단계를 표시한다 (최소 1단계)', async () => {
    const { getByText } = await render(<Light lightLevel={1} />);

    expect(getByText('1단계')).toBeTruthy();
  });

  it('lightLevel이 100이면 10단계를 표시한다', async () => {
    const { getByText } = await render(<Light lightLevel={100} />);

    expect(getByText('10단계')).toBeTruthy();
  });

  it('lightLevel prop이 없으면 기본값 1을 사용한다', async () => {
    const { getByText } = await render(<Light />);

    expect(getByText('1단계')).toBeTruthy();
  });

  it('lightLevel이 음수여도 렌더링 중 오류가 발생하지 않는다', async () => {
    const { getByText } = await render(<Light lightLevel={-10} />);

    expect(getByText('밝기')).toBeTruthy();
  });

  it('lightLevel이 100을 초과해도 렌더링 중 오류가 발생하지 않는다', async () => {
    const { getByText } = await render(<Light lightLevel={150} />);

    expect(getByText('밝기')).toBeTruthy();
  });

  it('채움 막대에 색을 칠하고 lightLevel만큼 너비를 채운다', async () => {
    const { getByTestId } = await render(<Light lightLevel={50} />);
    const fill = getByTestId('light-fill');

    expect(fill.props.className).toContain('bg-main-500');
    expect(fill.props.style).toEqual(expect.objectContaining({ width: '50%' }));
  });

  it('서버와 같이 10 단위로 내림해 단계를 계산한다 (15 -> 1단계, 0 -> 1단계)', async () => {
    const { getByText, rerender } = await render(<Light lightLevel={15} />);
    expect(getByText('1단계')).toBeTruthy();

    await rerender(<Light lightLevel={0} />);
    expect(getByText('1단계')).toBeTruthy();
  });
});
