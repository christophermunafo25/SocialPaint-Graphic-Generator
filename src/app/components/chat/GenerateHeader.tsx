import { HistoryIcon, PlusIcon } from "@/app/components/icons";
import { routeToUrl } from "../../router";
import { Button, PageHeader } from "../primitives";

/** Generate's page header over a chat (new brand, 13:2985): the chat's title
 * under "Generate", then History and New chat, both Neutral. "Generate"
 * starts a new chat. A chat with no title, and one that could not be
 * opened, reads "Chat"; while it loads a bar holds the title's place. */
export function GenerateHeader({
  title,
  loading,
  titleId,
  onNewChat,
  onHistory,
}: {
  title: string | null;
  loading?: boolean;
  titleId?: string;
  onNewChat(): void;
  onHistory(): void;
}) {
  return (
    <PageHeader
      currentId={titleId}
      crumbs={[
        { label: "Generate", href: routeToUrl({ name: "generate" }), onClick: onNewChat },
        { label: title ?? "Chat", pending: loading },
      ]}
      actions={
        <>
          <Button kind="neutral" icon={HistoryIcon} onClick={onHistory}>
            History
          </Button>
          <Button kind="neutral" icon={PlusIcon} onClick={onNewChat}>
            New chat
          </Button>
        </>
      }
    />
  );
}
