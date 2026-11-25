import { Link } from 'react-router';

export default function NotFoundPage() {
  return (
    <article className="page">
      <header className="lesson-head">
        <h1>没有找到这个页面</h1>
        <p className="lesson-head__lede">
          链接可能来自旧版课程。旧课程的地址不再保留，请从首页或能力地图进入新课时。
        </p>
      </header>
      <Link className="btn btn--primary" to="/">
        回到首页
      </Link>
    </article>
  );
}
