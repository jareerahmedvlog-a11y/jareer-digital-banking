export default function Loading() {
  return (
    <div className="card" aria-busy="true" aria-label="Loading demo">
      <div className="skeleton" style={{ width: "30%", marginBottom: 12 }} />
      <div className="skeleton" style={{ width: "70%", height: 42, marginBottom: 18 }} />
      <div className="skeleton" style={{ width: "100%", height: 120 }} />
    </div>
  );
}
