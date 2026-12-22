import { Button, Section, Text } from "@react-email/components";
import * as React from "react";

import { EmailLayout } from "./email-layout";
import {
  btnContainer,
  buttonColors,
  createButtonStyle,
  paragraph,
} from "./email-styles";

const button = createButtonStyle(buttonColors.default);

export const VerifyEmail = ({ verifyLink }: { verifyLink: string }) => (
  <EmailLayout
    preview="Xác minh email của bạn"
    footerText="Nếu bạn không tạo tài khoản Âm Lịch, hãy bỏ qua email này và đừng bấm vào nút xác minh."
  >
    <Text style={paragraph}>Chào bạn,</Text>
    <Text style={paragraph}>
      Bấm nút bên dưới để xác minh email. Sau đó bạn có thể nhận các sự kiện
      được người thân chia sẻ.
    </Text>
    <Section style={btnContainer}>
      <Button style={button} href={verifyLink}>
        Xác minh email
      </Button>
    </Section>
    <Text style={paragraph}>Đường dẫn này có hiệu lực trong 24 giờ.</Text>
  </EmailLayout>
);
