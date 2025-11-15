interface HistoryBarProps {
  history: number[];
}

export const HistoryBar = ({ history }: HistoryBarProps) => {
  if (history.length === 0) {
    return (
      <div className="history-bar">
        <div className="history-empty">等待历史数据</div>
      </div>
    );
  }

  return (
    <div className="history-bar">
      {history.map((value, idx) => (
        <span key={idx} className="history-item">
          {value.toFixed(2)}x
        </span>
      ))}
      <div className="history-controls">
        <button className="history-btn">−</button>
        <button className="history-btn">+</button>
        <button className="history-btn">↻</button>
      </div>
    </div>
  );
};

