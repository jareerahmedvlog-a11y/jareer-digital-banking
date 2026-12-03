export function Flash({ notice, error }: { notice?: string; error?: string }) {
  if (error) return <div className="flash bad" role="alert" data-testid="flash">{error}</div>;
  if (notice) return <div className="flash good" role="status" data-testid="flash">{notice}</div>;
  return null;
}

export function PageHeader({ kicker, title, text }: { kicker: string; title: string; text: string }) {
  return (
    <header className="page-head">
      <p className="kicker">{kicker}</p>
      <h1>{title}</h1>
      <p>{text}</p>
    </header>
  );
}

export function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      <p>{text}</p>
    </div>
  );
}
