import NotFoundBody from "@/components/view/NotFoundBody";
import PageTitle from "@/components/i18n/PageTitle";

export const metadata = { title: "Not found" };

/** Any URL no route matches — inside the site's own frame, not Next's
 *  unstyled default. */
export default function NotFound() {
  return (
    <main>
      <PageTitle title="Nothing here" />
      <NotFoundBody />
    </main>
  );
}
