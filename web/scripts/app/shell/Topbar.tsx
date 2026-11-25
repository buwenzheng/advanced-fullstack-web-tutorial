import { Link } from 'react-router';
import { LESSONS } from '../../course/blueprint';
import { buildReviewQueue } from '../../learning/review-queue';
import { useLearningState, useNow } from '../learn/hooks';
import SearchBox from './SearchBox';

interface TopbarProps {
  drawerOpen: boolean;
  onToggleDrawer: () => void;
}

export default function Topbar({ drawerOpen, onToggleDrawer }: TopbarProps) {
  const state = useLearningState();
  const now = useNow();
  const due = buildReviewQueue(state, LESSONS, now, Number.MAX_SAFE_INTEGER).length;

  return (
    <header className="topbar">
      <button
        className="icon-btn topbar__menu"
        id="menu-toggle"
        type="button"
        aria-label="打开课程目录"
        aria-expanded={drawerOpen}
        aria-controls="sidebar"
        onClick={onToggleDrawer}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M3 5.5h14M3 10h14M3 14.5h14" />
        </svg>
      </button>

      <Link className="brand" to="/" aria-label="程序员能力实验室（返回首页）">
        <span className="brand__mark" aria-hidden="true">
          <svg viewBox="0 0 32 32">
            <path d="M8 11l5 5-5 5" />
            <path d="M16 21h8" />
          </svg>
        </span>
        <span className="brand__text">
          <strong>程序员能力实验室</strong>
          <em>Predict · Practice · Recall</em>
        </span>
      </Link>

      <SearchBox />

      <div className="topbar__actions">
        <Link className="topbar__link" to="/review" title="今日复习">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 10a6 6 0 1 0 2-4.5M4 4v3h3" />
          </svg>
          <span>{due ? `复习 ${due}` : '复习'}</span>
        </Link>
        <Link className="topbar__link" to="/report" title="学习报告">
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4 16V9M8 16V5M12 16v-4M16 16V7" />
          </svg>
          <span>报告</span>
        </Link>
      </div>
    </header>
  );
}
