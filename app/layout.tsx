import "pretendard/dist/web/variable/pretendardvariable.css";
import "./style.css";
export const metadata = { title: "유아교육 연구실 · EduResearch AI" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
