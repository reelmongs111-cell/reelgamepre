import {ArrowLeft, Compass} from 'lucide-react';
import {GAMES_DATA} from '../data/reelArchiveData.ts';

interface NotFoundPageProps {
  pathname: string;
  onNavigate: (href: string) => void;
}

export function NotFoundPage({pathname, onNavigate}: NotFoundPageProps) {
  return (
    <section className="bg-[#080B09] py-20 sm:py-28">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center border border-[#C6A45A]/50 bg-[#09271E]">
          <Compass className="h-6 w-6 text-[#E8D29A]" />
        </div>
        <p className="font-mono-tabular text-xs tracking-[0.25em] uppercase text-[#C6A45A]">
          HTTP 404 · ARCHIVE ENTRY NOT FOUND
        </p>
        <h1 className="mt-3 text-3xl font-bold text-[#F3F0E7] sm:text-4xl">
          요청하신 페이지를 찾을 수 없습니다
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#A9B2AA] sm:text-base">
          입력하신 경로(<span className="font-mono-tabular text-[#E8D29A]">{pathname}</span>)가 존재하지 않거나 이동되었습니다. 아래 버튼을 통해 메인 아카이브 또는 대표 8종 문서로 이동해 주세요.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/#home');
            }}
            className="inline-flex min-h-[44px] items-center gap-2 border border-[#E8D29A] bg-gradient-to-r from-[#C6A45A] to-[#E8D29A] px-6 py-3 text-sm font-bold text-[#080B09]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>매거진 메인으로 이동</span>
          </a>
        </div>

        <div className="mt-12 border-t border-[#34463B] pt-8 text-left">
          <p className="mb-4 text-xs font-semibold tracking-wider uppercase text-[#C6A45A]">
            대표 릴게임 아카이브 바로가기
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {GAMES_DATA.map((game) => (
              <a
                key={game.slug}
                href={`/games/${game.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(`/games/${game.slug}`);
                }}
                className="border border-[#34463B] bg-[#121D18] px-3 py-2.5 text-center text-xs font-medium text-[#F3F0E7] transition-colors hover:border-[#C6A45A] hover:text-[#E8D29A]"
              >
                {game.titleKo}
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
