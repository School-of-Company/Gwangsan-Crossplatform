import { ActivityIndicator } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { KakaoMapMarkerWebView } from '../KakaoMapMarkerWebView';
import { getByType, queryByType } from '~/test-utils';

const KAKAO_JS_KEY = process.env.EXPO_PUBLIC_KAKAO_JS_KEY;

let lastWebViewProps: any = null;

jest.mock('react-native-webview', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    WebView: (props: any) => {
      lastWebViewProps = props;
      return ReactActual.createElement(View, { testID: 'kakao-webview' });
    },
  };
});

describe('KakaoMapMarkerWebView', () => {
  const center = { latitude: 35.1397, longitude: 126.7938 };

  beforeEach(() => {
    lastWebViewProps = null;
  });

  it('카카오 JS 키가 있으면 appKey와 중심 좌표가 담긴 HTML source로 WebView를 렌더링한다', async () => {
    const { getByTestId } = await render(<KakaoMapMarkerWebView center={center} />);

    expect(getByTestId('kakao-webview')).toBeTruthy();
    expect(lastWebViewProps.source.html).toContain(KAKAO_JS_KEY);
    expect(lastWebViewProps.source.html).toContain(String(center.latitude));
    expect(lastWebViewProps.source.html).toContain(String(center.longitude));
    expect(lastWebViewProps.source.baseUrl).toBe('http://localhost');
  });

  it('한글 장소명이 깨지지 않도록 UTF-8 charset meta 태그를 포함한다', async () => {
    await render(<KakaoMapMarkerWebView center={center} title="상무역 2번 출구" />);

    expect(lastWebViewProps.source.html).toContain('<meta charset="utf-8" />');
  });

  it('title(장소명)을 인포윈도우 내용에 그대로 포함한다', async () => {
    await render(<KakaoMapMarkerWebView center={center} title="상무역 2번 출구" />);

    expect(lastWebViewProps.source.html).toContain('상무역 2번 출구');
  });

  it('title이 없으면 인포윈도우를 생성하지 않는다', async () => {
    await render(<KakaoMapMarkerWebView center={center} />);

    expect(lastWebViewProps.source.html).not.toContain('InfoWindow');
  });

  it('title에 작은따옴표가 있어도 스크립트가 깨지지 않도록 JSON으로 안전하게 삽입한다', async () => {
    await render(<KakaoMapMarkerWebView center={center} title="It's here" />);

    expect(lastWebViewProps.source.html).toContain('textContent = "It\'s here"');
  });

  it('title에 HTML/스크립트가 섞여 있어도 textContent로만 삽입되고 태그로 해석되지 않는다(XSS 방지)', async () => {
    const malicious = '<img src=x onerror=alert(1)>';
    await render(<KakaoMapMarkerWebView center={center} title={malicious} />);

    const html = lastWebViewProps.source.html as string;
    // innerHTML/content로 직접 이어붙이지 않고, textContent 대입 코드만 존재해야 한다
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('infowindowContent.textContent =');
    expect(html).toContain('\\u003cimg src=x onerror=alert(1)\\u003e');
  });

  it('title에 </script>가 섞여 있어도 스크립트 태그가 조기 종료되지 않는다', async () => {
    const malicious = '</script><script>alert(1)</script>';
    await render(<KakaoMapMarkerWebView center={center} title={malicious} />);

    const html = lastWebViewProps.source.html as string;
    expect(html).not.toContain('</script><script>alert(1)</script>');
  });

  it('about:blank와 로컬 오리진만 허용하도록 originWhitelist를 좁히고 내비게이션을 검증한다', async () => {
    await render(<KakaoMapMarkerWebView center={center} />);

    expect(lastWebViewProps.originWhitelist).toEqual(['http://localhost', 'about:blank']);
    expect(lastWebViewProps.onShouldStartLoadWithRequest).toBeInstanceOf(Function);
    expect(lastWebViewProps.onShouldStartLoadWithRequest({ url: 'http://localhost/' })).toBe(true);
    expect(lastWebViewProps.onShouldStartLoadWithRequest({ url: 'about:blank' })).toBe(true);
    expect(lastWebViewProps.onShouldStartLoadWithRequest({ url: 'https://evil.example.com' })).toBe(
      false
    );
  });

  it('메시지를 받기 전까지 로딩 스피너를 보여준다', async () => {
    await render(<KakaoMapMarkerWebView center={center} />);

    expect(getByType(ActivityIndicator)).toBeTruthy();
  });

  it('지도 준비(ready) 메시지를 받으면 로딩 스피너를 걷어낸다', async () => {
    await render(<KakaoMapMarkerWebView center={center} />);

    await act(() => {
      lastWebViewProps.onMessage({ nativeEvent: { data: JSON.stringify({ type: 'ready' }) } });
    });

    expect(queryByType(ActivityIndicator)).toBeNull();
  });

  it('스피너가 사라진 뒤에도 WebView는 그대로 유지된다', async () => {
    const { getByTestId } = await render(<KakaoMapMarkerWebView center={center} />);

    await act(() => {
      lastWebViewProps.onMessage({ nativeEvent: { data: '{}' } });
    });

    expect(getByTestId('kakao-webview')).toBeTruthy();
  });
});
