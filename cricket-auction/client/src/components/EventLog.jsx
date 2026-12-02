export default function EventLog({ log }) {
  return (
    <div className="eventlog">
      <h4>Auction log</h4>
      <ul>
        {log.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
