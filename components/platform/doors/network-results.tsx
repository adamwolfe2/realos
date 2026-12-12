import { LinkedInMark } from "../artifacts/brand-logos";

const groups = [
  {
    name: "Recent",
    age: "Up to 90 days",
    connections: 70,
    people: 36,
    replies: 7,
  },
  {
    name: "Warm",
    age: "91 to 540 days",
    connections: 265,
    people: 84,
    replies: 11,
  },
  {
    name: "Dormant",
    age: "Over 540 days",
    connections: 420,
    people: 60,
    replies: 4,
  },
];

const messaged = groups.reduce((sum, group) => sum + group.people, 0);
const replies = groups.reduce((sum, group) => sum + group.replies, 0);

export function NetworkResults() {
  return (
    <figure className="ls-card overflow-hidden tabular-nums">
      <figcaption className="flex items-center justify-between gap-2 border-b border-border px-4 py-5 md:px-6">
        <span className="flex items-center gap-2 font-medium">
          <LinkedInMark size={22} /> LinkedIn results
        </span>
        <span className="text-xs text-[var(--gray-70)]">Sample data</span>
      </figcaption>
      <dl className="grid grid-cols-2 divide-x divide-border bg-accent py-5">
        {[
          ["People messaged", messaged],
          ["Replies", replies],
        ].map(([label, value]) => (
          <div className="px-4 md:px-6" key={label}>
            <dt className="text-sm">{label}</dt>
            <dd className="mt-1 text-4xl font-medium tracking-tight text-primary-dark md:text-5xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <table className="w-full text-right text-sm">
        <thead className="bg-secondary text-xs text-[var(--gray-70)]">
          <tr>
            <th scope="col" className="py-3 pl-4 text-left font-medium md:pl-6">
              Connections
            </th>
            <th scope="col" className="font-medium">
              Messaged
            </th>
            <th scope="col" className="pr-4 font-medium md:pr-6">
              Replies
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {groups.map((group) => (
            <tr key={group.name}>
              <th
                scope="row"
                className="py-4 pl-4 text-left font-medium md:pl-6"
              >
                {group.name} · {group.connections}
                <span className="mt-1 block text-xs font-normal text-[var(--gray-70)]">
                  {group.age}
                </span>
              </th>
              <td>{group.people}</td>
              <td className="pr-4 font-medium md:pr-6">{group.replies}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
