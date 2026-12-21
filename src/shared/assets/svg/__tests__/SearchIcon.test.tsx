import { render } from '@testing-library/react-native';
import { Path, Svg } from 'react-native-svg';
import { SearchIcon } from '../SearchIcon';
import { getByType } from '~/test-utils';

describe('SearchIcon', () => {
  it('기본 props로 렌더링된다', async () => {
    await render(<SearchIcon />);
    const svg = getByType(Svg);
    expect(svg.props.width).toBe(24);
    expect(svg.props.height).toBe(24);

    const path = getByType(Path);
    expect(path.props.fill).toBe('#B4B5B7');
  });

  it('커스텀 color, width, height props가 적용된다', async () => {
    await render(<SearchIcon color="#00ff00" width={30} height={40} />);
    const svg = getByType(Svg);
    expect(svg.props.width).toBe(30);
    expect(svg.props.height).toBe(40);

    const path = getByType(Path);
    expect(path.props.fill).toBe('#00ff00');
  });

  it('스냅샷 - 기본값', async () => {
    const { toJSON } = await render(<SearchIcon />);
    expect(toJSON()).toMatchSnapshot();
  });
});
