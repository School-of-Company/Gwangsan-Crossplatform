import { device, expect, element, by, waitFor } from 'detox';
import { collectCoverage } from './coverage';
import { launchAndSignIn } from './login';

// 운영 서버에 글이 남지 않도록 "등록하기"는 누르지 않고, 작성 화면 진입·입력까지만 확인한다
describe('게시글 작성', () => {
  afterAll(collectCoverage);

  beforeAll(async () => {
    await launchAndSignIn();
  }, 300000);

  it('글쓰기 버튼으로 서비스 글 작성 화면에 들어간다', async () => {
    await element(by.id('Footer-write-button')).tap();

    await waitFor(element(by.id('WriteEntryModal-type-SERVICE')))
      .toBeVisible()
      .withTimeout(5000);
    await element(by.id('WriteEntryModal-type-SERVICE')).tap();

    await waitFor(element(by.id('WriteEntryModal-mode-GIVER')))
      .toBeVisible()
      .withTimeout(5000);
    await element(by.id('WriteEntryModal-mode-GIVER')).tap();

    await waitFor(element(by.id('ItemForm-title-input')))
      .toBeVisible()
      .withTimeout(10000);
  });

  it('주제·내용·광산을 입력할 수 있고 광산에는 숫자만 남는다', async () => {
    // 화면이 작은 기기에서는 키보드가 올라오면 맨 아래 광산 입력이 가려지므로 광산부터 입력한다
    await element(by.id('ItemForm-gwangsan-input')).tap();
    // Android 숫자 키패드는 문자를 입력할 수 없어 키 입력(typeText)이 들어가지 않으므로 값을 직접 넣어
    // onChangeText의 숫자 필터만 확인한다. iOS 키보드(numbers-and-punctuation)는 문자를 입력할 수 있다
    if (device.getPlatform() === 'android') {
      await element(by.id('ItemForm-gwangsan-input')).replaceText('1a2');
    } else {
      await element(by.id('ItemForm-gwangsan-input')).typeText('1a2');
    }
    await element(by.id('ItemForm-title-input')).tap();
    await element(by.id('ItemForm-title-input')).replaceText('E2E 테스트 글');
    // Android는 키보드가 내용 입력을 덮어 탭이 키보드(y 키)에 눌리고 주제에 'Y'가 붙는다.
    // replaceText는 포커스 없이도 값을 넣으므로 Android에서는 탭하지 않는다
    if (device.getPlatform() !== 'android') {
      await element(by.id('ItemForm-content-input')).tap();
    }
    await element(by.id('ItemForm-content-input')).replaceText('E2E 시나리오 입력 확인');

    await expect(element(by.id('ItemForm-title-input'))).toHaveText('E2E 테스트 글');
    await expect(element(by.id('ItemForm-gwangsan-input'))).toHaveText('12');
    await expect(element(by.text('등록하기'))).toExist();
  });
});
