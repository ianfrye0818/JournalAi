const pill = 'rounded-full px-3 py-1 text-sm';

export function EntryTags({ tags, mood }: { tags: string[]; mood?: string | null }) {
  if (tags.length === 0 && !mood) return null;
  return (
    <ul aria-label="Mood and tags" className="mt-2 flex flex-wrap gap-2">
      {mood && <li className={`${pill} bg-accent-soft text-accent`}>{mood}</li>}
      {tags.map((tag) => (
        <li key={tag} className={`${pill} bg-element text-ink-2`}>
          #{tag}
        </li>
      ))}
    </ul>
  );
}
