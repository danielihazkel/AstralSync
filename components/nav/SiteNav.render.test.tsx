import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

let path = "/";
vi.mock("next/navigation", () => ({ usePathname: () => path }));
vi.mock("@/components/theme/ThemeToggle", () => ({ ThemeToggle: () => null }));

const { default: SiteNav } = await import("./SiteNav");
const { default: BottomTabs } = await import("./BottomTabs");

describe("SiteNav", () => {
  it("marks the current section", () => {
    path = "/synastry/group";
    const html = renderToStaticMarkup(<SiteNav />);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page" href="\/synastry"/);
  });

  it("marks Profiles on a profile page", () => {
    path = "/profile/";
    const html = renderToStaticMarkup(<SiteNav />);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page" href="\/profiles">Profiles</);
  });

  it("calls the moment page Sky now", () => {
    path = "/chart";
    const html = renderToStaticMarkup(<SiteNav />);
    expect(html).toMatch(/aria-current="page" href="\/chart">Sky now</);
  });
});

describe("BottomTabs", () => {
  it("shows five tabs and lights the one the page belongs to", () => {
    path = "/calendar/day/";
    const html = renderToStaticMarkup(<BottomTabs />);
    expect(html.match(/class="bottomTab"/g)).toHaveLength(5);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page" href="\/calendar"/);
  });

  it("lights More for a section without a tab of its own", () => {
    path = "/settings";
    const html = renderToStaticMarkup(<BottomTabs />);
    expect(html).toMatch(/aria-current="page" href="\/more"/);
  });
});
