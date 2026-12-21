import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import { ChatInput } from '../index';
import { useChatInput } from '~/widget/chat/model/useChatInput';
import { getByType, getAllByType, queryAllByProps } from '~/test-utils';
import { CHAT_MESSAGE_MAX_LENGTH } from '~/widget/chat/lib/chatMessageLimit';

jest.mock('~/widget/chat/model/useChatInput', () => ({
  useChatInput: jest.fn(),
}));

const mockUseChatInput = useChatInput as jest.Mock;

const makeChatInputReturn = (overrides: Record<string, unknown> = {}) => ({
  textMessage: '',
  selectedImages: [],
  isUploading: false,
  isSending: false,
  canSend: false,
  permissionAlertMessage: null,
  isUploadErrorAlertVisible: false,
  updateMessage: jest.fn(),
  handleImagePicker: jest.fn(),
  removeImage: jest.fn(),
  handleSendMessage: jest.fn(),
  resetInput: jest.fn(),
  closePermissionAlert: jest.fn(),
  closeUploadErrorAlert: jest.fn(),
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockUseChatInput.mockReturnValue(makeChatInputReturn());
});

describe('ChatInput', () => {
  it('textMessage 값을 TextInput에 표시한다', async () => {
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ textMessage: '안녕하세요' }));

    const { getByDisplayValue } = await render(<ChatInput onSendMessage={jest.fn()} />);

    expect(getByDisplayValue('안녕하세요')).toBeTruthy();
  });

  it('텍스트 입력 시 updateMessage가 호출된다', async () => {
    const updateMessage = jest.fn();
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ updateMessage }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    await fireEvent.changeText(getByType(TextInput), '새 메시지');

    expect(updateMessage).toHaveBeenCalledWith('새 메시지');
  });

  it('엔터(submitEditing)를 누르면 handleSendMessage가 호출된다', async () => {
    const handleSendMessage = jest.fn();
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ canSend: true, handleSendMessage }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    await fireEvent(getByType(TextInput), 'submitEditing');

    expect(handleSendMessage).toHaveBeenCalled();
  });

  it('입력 길이를 채팅 서버 한도(4000자)로 제한한다', async () => {
    await render(<ChatInput onSendMessage={jest.fn()} />);

    expect(CHAT_MESSAGE_MAX_LENGTH).toBe(4000);
    expect(getByType(TextInput).props.maxLength).toBe(CHAT_MESSAGE_MAX_LENGTH);
  });

  it('메시지 수정 모드에서도 같은 길이 제한을 적용한다', async () => {
    await render(
      <ChatInput
        onSendMessage={jest.fn()}
        editingMessage={{ messageId: 7, content: '원래 내용' }}
        onSubmitEdit={jest.fn()}
      />
    );

    expect(getByType(TextInput).props.maxLength).toBe(CHAT_MESSAGE_MAX_LENGTH);
  });

  it('onFocus prop이 TextInput에 전달된다', async () => {
    const onFocus = jest.fn();
    await render(<ChatInput onSendMessage={jest.fn()} onFocus={onFocus} />);

    await fireEvent(getByType(TextInput), 'focus');

    expect(onFocus).toHaveBeenCalled();
  });

  it('canSend=true이면 전송 버튼을 눌렀을 때 handleSendMessage가 호출된다', async () => {
    const handleSendMessage = jest.fn();
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ canSend: true, handleSendMessage }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    const buttons = getAllByType(TouchableOpacity);
    const sendButton = buttons[buttons.length - 1];
    expect(sendButton.props.disabled).toBe(false);

    await fireEvent.press(sendButton);

    expect(handleSendMessage).toHaveBeenCalled();
  });

  it('canSend=false이면 전송 버튼이 비활성화된다', async () => {
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ canSend: false }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    const buttons = getAllByType(TouchableOpacity);
    const sendButton = buttons[buttons.length - 1];

    expect(sendButton.props.disabled).toBe(true);
  });

  it('isSending=true이면 전송 버튼에 ActivityIndicator가 표시된다', async () => {
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ isSending: true, canSend: true }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    expect(getAllByType(ActivityIndicator).length).toBeGreaterThan(0);
  });

  it('isUploading=true이면 이미지 버튼에 ActivityIndicator가 표시되고 입력이 비활성화된다', async () => {
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ isUploading: true }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    expect(getAllByType(ActivityIndicator).length).toBeGreaterThan(0);
    expect(getByType(TextInput).props.editable).toBe(false);
  });

  it('disabled prop이 true이면 TextInput이 비활성화된다', async () => {
    await render(<ChatInput onSendMessage={jest.fn()} disabled />);

    expect(getByType(TextInput).props.editable).toBe(false);
  });

  it('이미지 버튼을 누르면 handleImagePicker가 호출된다', async () => {
    const handleImagePicker = jest.fn();
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ handleImagePicker }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    const buttons = getAllByType(TouchableOpacity);
    await fireEvent.press(buttons[0]);

    expect(handleImagePicker).toHaveBeenCalled();
  });

  it('사진 첨부 버튼에 스크린리더용 라벨과 버튼 역할을 지정한다', async () => {
    const { getByRole } = await render(<ChatInput onSendMessage={jest.fn()} />);

    expect(getByRole('button', { name: '사진 첨부' })).toBeTruthy();
    expect(getByRole('button', { name: '메시지 보내기' })).toBeTruthy();
  });

  it('선택된 이미지가 5장이면 이미지 버튼이 비활성화된다', async () => {
    const selectedImages = Array.from({ length: 5 }, (_, i) => ({
      imageId: i,
      imageUrl: `https://example.com/${i}.png`,
      localUri: `file://${i}.png`,
    }));
    mockUseChatInput.mockReturnValue(makeChatInputReturn({ selectedImages }));

    await render(<ChatInput onSendMessage={jest.fn()} />);

    const buttons = getAllByType(TouchableOpacity);
    // 이미지 미리보기 제거 버튼(5개) 다음이 카메라 버튼이다.
    const cameraButton = buttons[selectedImages.length];
    expect(cameraButton.props.disabled).toBe(true);
  });

  it('permissionAlertMessage가 있으면 권한 안내 AlertModal을 표시하고, 확인 시 closePermissionAlert를 호출한다', async () => {
    const closePermissionAlert = jest.fn();
    mockUseChatInput.mockReturnValue(
      makeChatInputReturn({
        permissionAlertMessage: '사진첨부를 위해 사진첩 접근 권한이 필요합니다.',
        closePermissionAlert,
      })
    );

    const { getByText } = await render(<ChatInput onSendMessage={jest.fn()} />);

    expect(getByText('권한 필요\n사진첨부를 위해 사진첩 접근 권한이 필요합니다.')).toBeTruthy();

    await fireEvent.press(getByText('확인'));

    expect(closePermissionAlert).toHaveBeenCalled();
  });

  it('isUploadErrorAlertVisible=true이면 업로드 오류 AlertModal을 표시하고, 확인 시 closeUploadErrorAlert를 호출한다', async () => {
    const closeUploadErrorAlert = jest.fn();
    mockUseChatInput.mockReturnValue(
      makeChatInputReturn({ isUploadErrorAlertVisible: true, closeUploadErrorAlert })
    );

    const { getByText } = await render(<ChatInput onSendMessage={jest.fn()} />);

    expect(getByText('오류\n이미지 업로드 중 오류가 발생했습니다.')).toBeTruthy();

    await fireEvent.press(getByText('확인'));

    expect(closeUploadErrorAlert).toHaveBeenCalled();
  });

  it('onSendMessage와 disabled를 useChatInput에 전달한다', async () => {
    const onSendMessage = jest.fn();
    await render(<ChatInput onSendMessage={onSendMessage} disabled />);

    expect(mockUseChatInput).toHaveBeenCalledWith({ onSendMessage, disabled: true });
  });

  describe('수정 모드', () => {
    const editingMessage = { messageId: 7, content: '원래 내용' };

    it('수정할 메시지가 들어오면 입력창을 그 내용으로 채우고 수정 중 표시를 보여준다', async () => {
      const updateMessage = jest.fn();
      mockUseChatInput.mockReturnValue(makeChatInputReturn({ updateMessage }));

      const { getByText, getByTestId } = await render(
        <ChatInput onSendMessage={jest.fn()} editingMessage={editingMessage} />
      );

      expect(updateMessage).toHaveBeenCalledWith('원래 내용');
      expect(getByText('메시지 수정 중')).toBeTruthy();
      expect(getByTestId('chat-input-cancel-edit')).toBeTruthy();
    });

    it('수정 모드가 끝나면 입력창을 비운다', async () => {
      const updateMessage = jest.fn();
      mockUseChatInput.mockReturnValue(makeChatInputReturn({ updateMessage }));
      const { rerender, queryByText } = await render(
        <ChatInput onSendMessage={jest.fn()} editingMessage={editingMessage} />
      );
      updateMessage.mockClear();

      await rerender(<ChatInput onSendMessage={jest.fn()} editingMessage={null} />);

      expect(updateMessage).toHaveBeenCalledWith('');
      expect(queryByText('메시지 수정 중')).toBeNull();
    });

    it('전송을 누르면 메시지를 보내지 않고 수정 내용을 제출한다', async () => {
      const handleSendMessage = jest.fn();
      const onSubmitEdit = jest.fn();
      mockUseChatInput.mockReturnValue(
        makeChatInputReturn({ textMessage: '고친 내용', handleSendMessage })
      );

      const { getByTestId } = await render(
        <ChatInput
          onSendMessage={jest.fn()}
          editingMessage={editingMessage}
          onSubmitEdit={onSubmitEdit}
        />
      );
      await fireEvent.press(getByTestId('chat-input-send'));

      expect(onSubmitEdit).toHaveBeenCalledWith('고친 내용');
      expect(handleSendMessage).not.toHaveBeenCalled();
    });

    it('내용이 비어 있으면 수정 제출 버튼이 비활성화된다', async () => {
      mockUseChatInput.mockReturnValue(makeChatInputReturn({ textMessage: '   ' }));

      const { getByTestId } = await render(
        <ChatInput onSendMessage={jest.fn()} editingMessage={editingMessage} />
      );

      expect(getByTestId('chat-input-send').props.accessibilityState?.disabled).toBe(true);
    });

    it('취소 버튼을 누르면 onCancelEdit을 호출한다', async () => {
      const onCancelEdit = jest.fn();
      const { getByTestId } = await render(
        <ChatInput
          onSendMessage={jest.fn()}
          editingMessage={editingMessage}
          onCancelEdit={onCancelEdit}
        />
      );

      await fireEvent.press(getByTestId('chat-input-cancel-edit'));

      expect(onCancelEdit).toHaveBeenCalled();
    });

    it('수정 모드에서는 사진 첨부 버튼을 숨긴다', async () => {
      const handleImagePicker = jest.fn();
      mockUseChatInput.mockReturnValue(makeChatInputReturn({ handleImagePicker }));

      await render(<ChatInput onSendMessage={jest.fn()} editingMessage={editingMessage} />);

      expect(queryAllByProps({ onPress: handleImagePicker })).toHaveLength(0);
    });
  });
});
