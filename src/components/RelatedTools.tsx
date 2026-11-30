import { ArrowUpRight } from 'lucide-react';
import { RELATED_TOOLS } from '../config/relatedTools';

export function RelatedTools() {
  return (
    <section
      aria-labelledby="related-tools-heading"
      className="border-t border-[#E5E3DC] pt-10"
    >
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2
            id="related-tools-heading"
            className="font-display text-lg font-semibold text-[#141413]"
          >
            Isprobaj i druge alate
          </h2>
          <p className="mt-1 text-sm text-[#575651]">
            Korisni mini alati i igre iz naše kolekcije bez instalacije i
            registracije.
          </p>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {RELATED_TOOLS.map((tool) => {
          const isExternal = tool.url.startsWith('http');

          return (
            <a
              key={tool.id}
              href={tool.url}
              target={isExternal ? '_blank' : undefined}
              rel={isExternal ? 'noopener noreferrer' : undefined}
              className="group flex flex-col justify-between rounded-xl border border-[#E5E3DC] bg-white p-5 transition-colors duration-150 hover:border-[#1D4ED8]/50 hover:bg-[#FAF9F6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <div>
                <p className="text-xs font-medium text-[#73716B]">
                  {tool.category}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-[#141413] group-hover:text-[#1D4ED8]">
                    {tool.name}
                  </h3>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-[#73716B] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#1D4ED8]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#575651]">
                  {tool.description}
                </p>
              </div>
            </a>
          );
        })}
      </div>
    </section>
  );
}
