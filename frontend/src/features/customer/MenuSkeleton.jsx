import Brand from '../../components/Brand';

export default function MenuSkeleton({ subtitle = 'Freshly crafted menu' }) {
  return (
    <main
      className="min-h-dvh bg-cm-canvas pb-[calc(48px+env(safe-area-inset-bottom))] font-sans text-cm-ink"
      aria-busy="true"
      aria-label="Loading menu"
    >
      <header className="border-b border-cm-line bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Brand variant="customer" subtitle={subtitle} />
          <div className="cm-shimmer h-8 w-[82px] rounded-full" />
        </div>
      </header>

      <section className="bg-gradient-to-br from-[#3f1718] to-[#522021]">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-2 px-4 pb-[22px] pt-5 sm:px-6 sm:pb-7 sm:pt-[26px]">
          <div className="cm-shimmer h-5 w-28 rounded-full opacity-35" />
          <div className="cm-shimmer h-[30px] w-[min(290px,75%)] rounded-lg opacity-35" />
          <div className="cm-shimmer h-3.5 w-[min(360px,90%)] rounded-lg opacity-25" />
        </div>
      </section>

      <div className="sticky top-0 z-10 border-b border-cm-line/90 bg-cm-canvas/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-2.5 px-4 pb-2.5 pt-3 sm:flex-row sm:items-center sm:gap-3.5 sm:px-6 sm:py-3">
          <div className="cm-shimmer h-11 w-full shrink-0 rounded-[14px] sm:w-[260px] lg:w-[300px]" />
          <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto pb-1">
            {[74, 118, 92, 68, 62].map((width, index) => (
              <div
                key={index}
                className="cm-shimmer h-9 shrink-0 rounded-full"
                style={{ width }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1180px] px-4 pb-6 pt-2 sm:px-6">
        {[0, 1].map((section) => (
          <section className="my-6 mb-7" key={section}>
            <div className="mb-3.5 border-b border-cm-line/75 pb-2">
              <div className="cm-shimmer h-6 w-36 rounded-lg" />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-[18px]">
              {[0, 1, 2].map((card) => (
                <div
                  className="grid min-h-[114px] grid-cols-[108px_1fr] overflow-hidden rounded-[18px] border border-cm-line bg-white shadow-cm-card sm:min-h-[132px] sm:grid-cols-[124px_1fr] lg:min-h-[136px] lg:grid-cols-[118px_1fr]"
                  key={card}
                >
                  <div className="cm-shimmer h-full w-full" />
                  <div className="flex flex-col gap-2 px-3.5 py-3.5">
                    <div className="cm-shimmer h-4 w-[72%] rounded-lg" />
                    <div className="cm-shimmer h-3 w-[92%] rounded-lg" />
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="cm-shimmer h-[18px] w-14 rounded-lg" />
                      <div className="cm-shimmer h-[38px] w-[74px] rounded-[11px]" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
