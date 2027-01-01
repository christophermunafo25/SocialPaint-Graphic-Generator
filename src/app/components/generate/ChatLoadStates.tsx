import React, { useEffect } from "react";
import { useFullViewport } from "../layout/ChromeContext";
import { Page } from "../layout/Page";
import { ErrorState } from "../ErrorState";
import { PlusIcon } from "@/app/components/icons";
import { ChatComposer } from "../chat/ChatComposer";
import { GenerateHeader } from "../chat/GenerateHeader";
import { AssistantMessage } from "../chat/Messages";
import { Button, EmptyState, ResultCardSkeleton, Skeleton } from "../primitives";
import { AREA_ICON } from "../areas";
import { takeComposerFocus } from "./composerFocus";

/** The thread's composer placeholder (PROMPT §7.9), here and on the page. */
export const THREAD_PLACEHOLDER = "Ask for changes or describe a new post";

const noop = () => {};

/** The actions every state of a saved chat's page keeps in its header. */
interface ChatPageActions {
  onNewChat(): void;
  onHistory(): void;
}

/**
 * A saved chat while it opens (PROMPT §9.8): the record, then the
 * templates its library drafts fill, load before the thread can show. The
 * thread states' own layout stands in, so nothing moves when the chat
 * lands: the header (a bar for the title until it is known; History and New
 * chat already work), then a sketch of an exchange
 * in the thread (the member's bubble, the mark, a status line and the
 * Result card's Loading state, all Skeletons), and the dock with its
 * composer inert. The sketch is decoration; the thread
 * announces itself once as busy. A template chat brings its own header.
 */
export function ChatLoading({
  onNewChat,
  onHistory,
  header,
}: ChatPageActions & { header?: React.ReactNode }) {
  return (
    <Page
      layout={{ className: "sp-chat-page", state: "thread" }}
      header={
        header ?? (
          <GenerateHeader title={null} loading onNewChat={onNewChat} onHistory={onHistory} />
        )
      }
    >
      <div className="sp-chat-split">
        <div className="sp-chat-split__chat">
          <div className="sp-chat-thread-frame">
            <div
              className="sp-chat-thread"
              role="status"
              aria-busy="true"
              aria-label="Loading chat"
            >
              <div className="sp-chat-thread__column" aria-hidden>
                {/* A one-line bubble: 12 around a line of Body/L. */}
                <div className="sp-tchat-user">
                  <Skeleton shape="block" width="min(320px, 70%)" height={36} radius="full" />
                </div>
                <AssistantMessage message={<Skeleton width={360} />}>
                  <ResultCardSkeleton />
                </AssistantMessage>
              </div>
            </div>
          </div>
          <div className="sp-chat-dock">
            <div className="sp-chat-dock__composer">
              <ChatComposer
                value=""
                onChange={noop}
                photo={null}
                onPhotoChange={noop}
                running={false}
                onSubmit={noop}
                onStop={noop}
                placeholder={THREAD_PLACEHOLDER}
                disabled
              />
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}

/**
 * A saved chat that could not be opened (PROMPT §9.8), in History's
 * language for the same failures (§8.6): `error` is a load that failed
 * (the network, or the store), with Try again; `missing` is an address
 * that names no chat of the member's in this workspace (deleted, another
 * member's, another workspace's, or not a chat id at all). The header
 * keeps History and New chat, and a focus request meant for the chat's
 * composer is dropped, so it never lands on a later page instead. A
 * template chat brings its own header, as it does while it loads.
 */
export function ChatUnavailable({
  onNewChat,
  onHistory,
  header,
  ...failure
}: ChatPageActions & { header?: React.ReactNode } & (
    { reason: "error"; onRetry(): void } | { reason: "missing" }
  )) {
  useFullViewport(true);
  useEffect(() => {
    takeComposerFocus();
  }, []);
  return (
    <Page
      kind="self"
      layout={{ className: "sp-chat-page", state: "thread" }}
      header={header ?? <GenerateHeader title={null} onNewChat={onNewChat} onHistory={onHistory} />}
    >
      <div className="sp-chat-unavailable">
        {failure.reason === "error" ? (
          <ErrorState
            title="We couldn't load this chat."
            detail="Check your connection and try again."
            onRetry={failure.onRetry}
          />
        ) : (
          <EmptyState
            icon={AREA_ICON.generate}
            title="We couldn't find this chat."
            action={
              <Button kind="primary" icon={PlusIcon} onClick={onNewChat}>
                New chat
              </Button>
            }
          >
            It may have been deleted, or it was started in another workspace or account.
          </EmptyState>
        )}
      </div>
    </Page>
  );
}
