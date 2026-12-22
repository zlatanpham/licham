import { type Metadata } from "next";

export const metadata: Metadata = {
  title: "Chính sách quyền riêng tư - Âm Lịch Việt Nam",
};

const sections = [
  {
    title: "Dữ liệu chúng tôi lưu",
    items: [
      "Tài khoản: tên, email và mật khẩu đã được mã hóa một chiều (nếu bạn đặt mật khẩu).",
      "Khi đăng nhập bằng Google: tên, email, ảnh đại diện, mã định danh tài khoản Google và mã xác thực do Google cấp. Chúng tôi không truy cập Gmail, Lịch hay Drive của bạn.",
      "Nội dung bạn tạo: sự kiện âm lịch, danh sách chia sẻ và thông tin văn khấn, gồm tên, pháp danh và năm sinh của những người bạn thêm vào.",
      "Thông báo: địa chỉ nhận thông báo đẩy của thiết bị, nếu bạn bật tính năng này.",
    ],
  },
  {
    title: "Cách chúng tôi sử dụng",
    items: [
      "Để đăng nhập, hiển thị sự kiện, gửi nhắc nhở và gửi email chia sẻ hoặc đặt lại mật khẩu.",
      "Chúng tôi không bán dữ liệu và không dùng dữ liệu cho quảng cáo.",
    ],
  },
  {
    title: "Chia sẻ dữ liệu",
    items: [
      "Người bạn mời chia sẻ sẽ thấy tên, email và các sự kiện bạn chia sẻ.",
      "Các nhà cung cấp giúp vận hành ứng dụng: Vercel (máy chủ), Neon (cơ sở dữ liệu), Resend (email), Google (đăng nhập) và dịch vụ thông báo đẩy của trình duyệt.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-8 py-12">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl">
          Chính sách quyền riêng tư
        </h1>
        <p className="text-muted-foreground text-sm">
          Cập nhật ngày 22 tháng 12, 2026
        </p>
      </div>
      {sections.map((section) => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-lg font-semibold">{section.title}</h2>
          <ul className="list-disc space-y-2 pl-5">
            {section.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Xóa dữ liệu và liên hệ</h2>
        <p>
          Bạn có thể gỡ quyền của ứng dụng trong{" "}
          <a
            href="https://myaccount.google.com/connections"
            className="underline underline-offset-4"
          >
            tài khoản Google
          </a>{" "}
          bất cứ lúc nào. Để yêu cầu xóa tài khoản hoặc đặt câu hỏi, hãy liên hệ
          qua{" "}
          <a
            href="https://github.com/zlatanpham/am-lich/issues"
            className="underline underline-offset-4"
          >
            GitHub
          </a>
          . Vui lòng không đăng thông tin cá nhân công khai.
        </p>
      </section>
    </div>
  );
}
