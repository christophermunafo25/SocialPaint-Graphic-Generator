import React from "react";
import photoPlaceholder from "@/assets/socialpaint/photo-placeholder.jpg";
import { PublicLinksBody } from "../components/admin/TemplateLinksDialog";
import {
  AddColorButton,
  ColorCard,
  ColorDot,
  ProgressSegments,
  Question,
  WorkspacePreview,
} from "../components/onboarding/pieces";
import {
  BrandTemplatesIcon,
  BuildingIcon,
  CloseIcon,
  DocIcon,
  DownloadIcon,
  GenerateIcon,
  GlobeIcon,
  ImageIcon,
  InsightsIcon,
  LinkIcon,
  LoaderIcon,
  MinusIcon,
  MoonIcon,
  MoreIcon,
  PenIcon,
  PlusIcon,
  SettingsIcon,
  SunIcon,
  TrashIcon,
  UsersIcon,
} from "@/app/components/icons";
import * as IconSet from "@/app/components/icons";
import { BrandLockup, BrandLockupMark, BrandMark } from "@/app/components/BrandMark";
import faviconUrl from "@/assets/socialpaint/favicon.svg";
import {
  Avatar,
  Badge,
  ColorDot as LibraryColorDot,
  Button,
  Checkbox,
  Chip,
  DetailTag,
  Field,
  FooterLinks,
  IconButton,
  Input,
  VariationTile,
  Menu,
  MenuDivider,
  MenuItem,
  MenuItemStatic,
  MenuLabel,
  MenuLabelStatic,
  MenuPanel,
  Modal,
  ModalPanel,
  NavItem,
  PlatformChip,
  Progress,
  ProgressBar,
  Radio,
  ResultCard,
  ResultCardArt,
  ResultCardSkeleton,
  Search,
  SearchField,
  Segment,
  SegmentedControl,
  Select,
  SendButton,
  SettingsCard,
  Skeleton,
  SettingsRailItem,
  Stat,
  Stepper,
  Switch,
  Tab,
  Table,
  TableCell,
  TableRow,
  Tabs,
  Tag,
  TextArea,
  Upload,
  Toast,
  Tooltip,
  OptionTile,
  OptionRadioGroup,
  OptionCheckboxGroup,
  PageHeader,
  SaveStatus,
  type ButtonKind,
  type ButtonSize,
} from "@/app/components/primitives";
import { UiContextProvider } from "@/app/components/primitives/UiContext";

export interface SheetGroup {
  title: string;
  render(): React.ReactNode;
}

const KINDS: ButtonKind[] = ["primary", "neutral", "ghost", "destructive"];
const SIZES: ButtonSize[] = ["lg", "md", "sm"];

/** The working sheet's groups: the keyboard ring on every control, then
 * live controls to click and Tab through, and the Product components that
 * are rebuilt in later phases. */
export const SHEET_GROUPS: SheetGroup[] = [
  {
    title: "Focus",
    render: () => <FocusGroup />,
  },
  {
    title: "Shapes",
    render: () => <ShapesGroup />,
  },
  {
    title: "Buttons",
    render: () => (
      <>
        {KINDS.map((kind) => (
          <div key={kind} className="dev-ui-sheet__line">
            {SIZES.map((size) => (
              <Button key={size} kind={kind} size={size}>
                Button
              </Button>
            ))}
            <Button kind={kind} icon={DownloadIcon}>
              Download
            </Button>
            <Button kind={kind} icon={LoaderIcon} aria-busy="true">
              Saving
            </Button>
            <Button kind={kind} disabled>
              Disabled
            </Button>
          </div>
        ))}
        <div className="dev-ui-sheet__line">
          <SendButton label="Send" />
          <SendButton label="Stop" action="stop" />
          <IconButton icon={PlusIcon} label="Attach" />
        </div>
      </>
    ),
  },
  {
    title: "Icon buttons",
    render: () => <IconButtonsGroup />,
  },
  {
    title: "Fields and pickers",
    render: () => <FieldsGroup />,
  },
  {
    title: "Toggles",
    render: () => <TogglesGroup />,
  },
  {
    title: "Chips and tags",
    render: () => <ChipsGroup />,
  },
  {
    title: "Navigation, menus and overlays",
    render: () => <NavigationGroup />,
  },
  {
    title: "Previews and containers",
    render: () => <ContainersGroup />,
  },
  {
    title: "Icons",
    render: () => <IconsGroup />,
  },
  {
    title: "Logo",
    render: () => <LogoGroup />,
  },
  {
    title: "Onboarding (Phase 8b)",
    render: () => <OnboardingGroup />,
  },
];

/** Onboarding's pieces (Figma 257:2): the Option tile in its states and
 * groups, the progress bar, colours and the workspace preview. */
function OnboardingGroup() {
  const [role, setRole] = React.useState<string | undefined>("marketing");
  const [makers, setMakers] = React.useState<string[]>(["team"]);
  return (
    <>
      <div className="dev-ui-sheet__line">
        <OptionTile label="Default" icon={GenerateIcon} selected={false} style={{ width: 234 }} />
        <OptionTile
          label="Hover"
          icon={GenerateIcon}
          selected={false}
          data-demo-state="hover"
          style={{ width: 234 }}
        />
        <OptionTile label="Selected" icon={GenerateIcon} selected style={{ width: 234 }} />
        <OptionTile
          label="Focus"
          icon={GenerateIcon}
          selected={false}
          data-demo-state="focus"
          style={{ width: 234 }}
        />
      </div>
      <div className="dev-ui-sheet__panel" style={{ width: 480, display: "grid", gap: 32 }}>
        <ProgressSegments done={2} />
        <Question label="What is your role?" labelId="dev-role">
          <OptionRadioGroup
            aria-labelledby="dev-role"
            layout="grid"
            value={role}
            onChange={setRole}
            options={[
              { value: "marketing", label: "Marketing", icon: GenerateIcon },
              { value: "design", label: "Design", icon: PenIcon },
              { value: "people", label: "People and recruiting", icon: UsersIcon },
              { value: "other", label: "Something else", icon: GlobeIcon },
            ]}
          />
        </Question>
        <Question label="Who will be making graphics?" labelId="dev-makers">
          <OptionCheckboxGroup
            aria-labelledby="dev-makers"
            layout="hug"
            values={makers}
            onChange={setMakers}
            options={[
              { value: "team", label: "My marketing team" },
              { value: "employees", label: "Employees across the company" },
              { value: "me", label: "Just me" },
            ]}
          />
        </Question>
        <Question label="What are your brand colors?" error="Pick a color first.">
          <div className="sp-onb-colors">
            <ColorDot hex="#0F4C5C" name="Deep teal" onRemove={() => {}} />
            <ColorDot hex="#2EC4B6" name="Teal" />
            <AddColorButton shape="dot" />
          </div>
        </Question>
        <div className="sp-onb-colors" data-cards>
          <ColorCard hex="#0F4C5C" name="Deep teal" />
          <ColorCard hex="#F7F4EC" name="Paper" />
          <AddColorButton shape="tile" />
        </div>
      </div>
      <div className="dev-ui-sheet__panel" data-theme="light">
        <WorkspacePreview state={{ person: { name: "Jordan Lee", detail: "Marketing" } }} />
        <WorkspacePreview
          state={{
            person: { name: "Jordan Lee", detail: "Marketing" },
            workspace: { name: "Acme Studios", detail: "My company · 11–50 people" },
            firstUp: { title: "Hiring posts", detail: "LinkedIn" },
            brand: { colors: ["#0F4C5C", "#2EC4B6", "#FFBF69", "#F7F4EC"], font: "Manrope" },
          }}
        />
      </div>
    </>
  );
}

/** Corners by context (J74): the same parts with the app's values and, under
 * data-context="editor", with the template editor's. Under them a filter
 * row, where every control has one height (J75) and a Select is a pill (J74),
 * and the skeletons a filter, a field and a line of text wait behind. */
function ShapesGroup() {
  const [query, setQuery] = React.useState("");
  const [look, setLook] = React.useState("moss");
  const [platform, setPlatform] = React.useState("instagram");
  const [count, setCount] = React.useState(2);
  const platforms = [
    { id: "instagram", label: "Instagram" },
    { id: "linkedin", label: "LinkedIn" },
  ];
  return (
    <>
      <div className="dev-ui-sheet__panel">
        {(["app", "editor"] as const).map((context) => (
          <UiContextProvider key={context} value={context}>
            <div
              className="dev-ui-w-288 dev-ui-sheet__stack"
              data-context={context === "editor" ? "editor" : undefined}
            >
              <span className="t-label-m">{context === "editor" ? "Editor" : "App"}</span>
              <div className="dev-ui-sheet__line">
                <Button>Button</Button>
                <Button kind="neutral" size="sm">
                  Button
                </Button>
                <IconButton icon={PlusIcon} label="Add" />
                <IconButton variant="ghost" size="sm" icon={MoreIcon} label="More actions" />
              </div>
              <Input aria-label="Headline" placeholder="Creative Director" />
              <Select ariaLabel="Variation" value={look} options={LOOKS} onSelect={setLook} />
              <Search
                label="Search templates"
                placeholder="Search templates"
                value={query}
                onChange={setQuery}
              />
              <Stepper
                label="Variations"
                kind="outlined"
                value={count}
                min={1}
                max={3}
                onChange={setCount}
              />
              <TextArea
                aria-label="Description"
                placeholder="What the role is and who it is for."
              />
              <Upload placeholder="Add a photo" />
              <SegmentedControl
                aria-label="Platform"
                options={platforms}
                selectedId={platform}
                onSelect={setPlatform}
              />
              <div className="dev-ui-sheet__line">
                <Chip>Logos</Chip>
                <PlatformChip platform="instagram">Instagram</PlatformChip>
              </div>
              <NavItem icon={GenerateIcon} selected>
                Generate
              </NavItem>
              <MenuPanel>
                <MenuLabelStatic>Template</MenuLabelStatic>
                <MenuItemStatic icon={PenIcon} data-demo-state="hover">
                  Rename
                </MenuItemStatic>
                <MenuItemStatic icon={TrashIcon}>Delete</MenuItemStatic>
              </MenuPanel>
              <Toast message="Link copied" />
            </div>
          </UiContextProvider>
        ))}
      </div>
      <div className="sp-bar dev-ui-sheet__line">
        <PlatformChip platform="instagram" selected>
          Instagram
        </PlatformChip>
        <Chip>Drafts</Chip>
        <Select hug ariaLabel="Variation" value={look} options={LOOKS} onSelect={setLook} />
        <SegmentedControl
          aria-label="Platform"
          options={platforms}
          selectedId={platform}
          onSelect={setPlatform}
        />
        <Button kind="neutral">Export CSV</Button>
        <SearchField
          open
          size="md"
          onOpenChange={() => {}}
          value={query}
          onChange={setQuery}
          onClear={() => setQuery("")}
          label="Search templates"
          placeholder="Search templates"
          focusOnOpen={false}
        />
      </div>
      <div className="dev-ui-sheet__line">
        <Skeleton width={96} height={36} radius="pill" />
        <Skeleton width={200} height={40} radius="control" />
        <Skeleton width={200} />
      </div>
    </>
  );
}

/** Every control with its keyboard ring held on: stroke/focus of
 * border/focus, focus/offset outside the control. The boards draw Focus
 * only for the fields. */
function FocusGroup() {
  const noop = () => {};
  return (
    <>
      <div className="dev-ui-sheet__line dev-ui-sheet__line--focus">
        {KINDS.map((kind) => (
          <Button key={kind} kind={kind} data-demo-state="focus">
            Button
          </Button>
        ))}
        <IconButton icon={CloseIcon} label="Close" data-demo-state="focus" />
        <IconButton variant="ghost" icon={SettingsIcon} label="Settings" data-demo-state="focus" />
        <SendButton label="Send" data-demo-state="focus" />
        <Chip data-demo-state="focus">Instagram</Chip>
        <Chip selected data-demo-state="focus">
          LinkedIn
        </Chip>
        <Switch checked onChange={noop} ariaLabel="Allow photo uploads" data-demo-state="focus" />
        <Checkbox checked onChange={noop} label="Allow photo uploads" data-demo-state="focus" />
        <Radio checked onChange={noop} label="Team fills in" data-demo-state="focus" />
        <Segment data-demo-state="focus">Instagram</Segment>
        <Tab style={{ flex: "none" }} data-demo-state="focus">
          Design
        </Tab>
      </div>
      <div className="dev-ui-sheet__line dev-ui-sheet__line--focus">
        <Input
          className="dev-ui-w-200"
          aria-label="Headline"
          placeholder="Creative Director"
          readOnly
          data-demo-state="focus"
        />
        <Select
          className="dev-ui-w-200"
          ariaLabel="Variation"
          value="moss"
          options={LOOKS}
          onSelect={noop}
          data-demo-state="focus"
        />
        <Search
          className="dev-ui-w-200"
          label="Search templates"
          placeholder="Search templates"
          value=""
          onChange={noop}
          data-demo-state="focus"
        />
        <SearchField
          open={false}
          onOpenChange={noop}
          value=""
          onChange={noop}
          onClear={noop}
          label="Search templates"
          focusOnOpen={false}
          data-demo-state="focus"
        />
        <div className="dev-ui-w-288">
          <Upload placeholder="Add a photo" data-demo-state="focus" />
        </div>
      </div>
      <div className="dev-ui-sheet__line dev-ui-sheet__line--focus">
        <NavItem icon={GenerateIcon} className="dev-ui-w-200" data-demo-state="focus">
          Generate
        </NavItem>
        <MenuPanel>
          <MenuItemStatic icon={ImageIcon} data-demo-state="focus">
            Photo
          </MenuItemStatic>
        </MenuPanel>
        <Table className="dev-ui-w-400" aria-label="Public links">
          <TableRow title="Newsletter readers" subtitle="Webinar invite" data-demo-state="focus">
            <TableCell>31</TableCell>
          </TableRow>
        </Table>
      </div>
    </>
  );
}

function IconButtonsGroup() {
  const [value, setValue] = React.useState(1);
  return (
    <div className="dev-ui-sheet__panel">
      <IconButton icon={CloseIcon} label="Close" />
      <IconButton icon={CloseIcon} label="Close (disabled)" disabled />
      <IconButton variant="ghost" icon={SettingsIcon} label="Settings" />
      <IconButton variant="ghost" icon={SettingsIcon} label="Settings (selected)" selected />
      <IconButton variant="ghost" icon={SettingsIcon} label="Settings (disabled)" disabled />
      <IconButton
        variant="ghost"
        size="sm"
        icon={MoreIcon}
        label="More actions"
        aria-haspopup="menu"
        aria-expanded={false}
      />
      <IconButton
        variant="ghost"
        size="sm"
        icon={MoreIcon}
        label="More actions (disabled)"
        disabled
      />
      <IconButton
        variant="ghost"
        size="sm"
        icon={{ light: SunIcon, dark: MoonIcon }}
        label="Switch theme"
      />
      <IconButton
        variant="ghost"
        size="sm"
        icon={MinusIcon}
        label="Decrease (disabled)"
        focusableWhenDisabled
        disabled
      />
      <Stepper label="Variations" value={value} min={1} max={3} onChange={setValue} />
      <Stepper
        label="Variations, outlined"
        kind="outlined"
        value={value}
        min={1}
        max={3}
        onChange={setValue}
      />
      <Stepper
        label="Variations, touch"
        kind="outlined"
        density="touch"
        value={value}
        min={1}
        max={3}
        onChange={setValue}
      />
      <IconButton variant="ghost" size="compact" icon={MoreIcon} label="More actions, compact" />
      <IconButton variant="ghost" size="xs" icon={PlusIcon} label="Add, extra small" />
    </div>
  );
}

const LOOKS = [
  { value: "moss", label: "Moss" },
  { value: "lime", label: "Lime" },
  { value: "ocean", label: "Ocean" },
];

/** A portrait for the Upload specimen: the placeholder the template cards
 * use. */
const SAMPLE_PHOTO = photoPlaceholder;

/** A link for the Public links dialog (168:758): the local backend issues
 * no links. */
const SAMPLE_LINKS = [
  {
    id: "link-1",
    companyId: "co",
    templateId: "tpl",
    name: "Recruiting partners",
    allowUploads: true,
    pinnedVariantId: null,
    expiresAt: null,
    useCap: null,
    useCount: 37,
    revokedAt: null,
    createdAt: "2026-09-14T12:00:00.000Z",
    lastUsedAt: "2026-09-30T12:00:00.000Z",
    heading: "Tell people you're going",
    message: null,
    pageStyle: null,
  },
];

function FieldsGroup() {
  const [look, setLook] = React.useState("moss");
  const [platform, setPlatform] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [open, setOpen] = React.useState(false);
  return (
    <div className="dev-ui-sheet__panel">
      <div className="dev-ui-w-288 dev-ui-sheet__stack">
        <Field label="Headline">
          <Input placeholder="Creative Director" />
        </Field>
        <Field label="Headline" error="Add a headline.">
          <Input />
        </Field>
        <Field label="Location">
          <Input density="compact" placeholder="Chicago" />
        </Field>
        <Field label="Width">
          <Input density="compact" prefix="W" suffix="px" defaultValue="1080" />
        </Field>
        <Field label="Headline, touch">
          <Input density="touch" placeholder="Creative Director" />
        </Field>
        <Field label="Description">
          <TextArea placeholder="What the role is and who it is for." />
        </Field>
        <Field label="Disabled">
          <Input disabled value="Locked by the template" readOnly />
        </Field>
        <Field label="Location" edited optional>
          <Input defaultValue="Remote" />
        </Field>
        <Field label="Caption" action={{ label: "Copy", onClick: () => {} }}>
          <TextArea defaultValue="Come paint with us." />
        </Field>
        <Field label="Photo" optional>
          <Upload placeholder="Add a photo" />
        </Field>
        <Upload placeholder="Add a photo" thumbnail={SAMPLE_PHOTO} fileName="portrait.jpg" />
      </div>
      <div className="dev-ui-w-288 dev-ui-sheet__stack">
        <Field label="Look">
          <Select ariaLabel="Look" value={look} options={LOOKS} onSelect={setLook} />
        </Field>
        <Field label="Look, touch">
          <Select
            ariaLabel="Look, touch"
            density="touch"
            value={look}
            options={LOOKS}
            onSelect={setLook}
          />
        </Field>
        <Select
          ariaLabel="Look, disabled"
          value={undefined}
          placeholder="Pick a look"
          options={LOOKS}
          onSelect={setLook}
          disabled
        />
        <div className="dev-ui-sheet__line">
          <Select
            density="compact"
            hug
            ariaLabel="Platform"
            value={platform}
            options={[
              { value: "", label: "Any platform" },
              { value: "instagram", label: "Instagram" },
              { value: "linkedin", label: "LinkedIn" },
            ]}
            onSelect={setPlatform}
          />
          <Select
            hug
            ariaLabel="Date range"
            value="30"
            options={[{ value: "30", label: "Last 30 days" }]}
            onSelect={() => {}}
          />
        </div>
        <SearchField
          open={open}
          onOpenChange={setOpen}
          value={query}
          onChange={setQuery}
          onClear={() => setQuery("")}
          label="Search templates"
          placeholder="Search templates"
        />
      </div>
    </div>
  );
}

function TogglesGroup() {
  const [on, setOn] = React.useState(true);
  const [off, setOff] = React.useState(false);
  const [platform, setPlatform] = React.useState("instagram");
  const [metric, setMetric] = React.useState("exports");
  const [check, setCheck] = React.useState<boolean | "mixed">("mixed");
  const [rows, setRows] = React.useState("all");
  return (
    <div className="dev-ui-sheet__panel">
      <Switch checked={on} onChange={setOn} ariaLabel="Allow photo uploads" />
      <Switch checked={off} onChange={setOff} ariaLabel="Fields may override type styles" />
      <Switch checked={false} onChange={() => {}} ariaLabel="Disabled switch" disabled />
      <Switch checked onChange={() => {}} ariaLabel="Disabled switch, on" disabled />
      <Checkbox checked={check} onChange={setCheck} label="Include drafts" />
      <Checkbox checked={false} onChange={() => {}} label="Off" />
      <Checkbox checked onChange={() => {}} label="On" />
      <Checkbox checked={false} onChange={() => {}} label="Disabled" disabled />
      <Checkbox checked onChange={() => {}} label="Disabled, on" disabled />
      <Radio
        name="dev-rows"
        value="all"
        checked={rows === "all"}
        onChange={() => setRows("all")}
        label="All rows"
      />
      <Radio
        name="dev-rows"
        value="problems"
        checked={rows === "problems"}
        onChange={() => setRows("problems")}
        label="Rows with problems"
      />
      <Radio checked={false} onChange={() => {}} label="Disabled" disabled />
      <Radio checked onChange={() => {}} label="Disabled, on" disabled />
      <SegmentedControl
        aria-label="Platform"
        options={[
          { id: "instagram", label: "Instagram" },
          { id: "linkedin", label: "LinkedIn" },
        ]}
        selectedId={platform}
        onSelect={setPlatform}
      />
      <SegmentedControl
        aria-label="Platform, compact"
        density="compact"
        options={[
          { id: "instagram", label: "Instagram" },
          { id: "linkedin", label: "LinkedIn" },
        ]}
        selectedId={platform}
        onSelect={setPlatform}
      />
      <SegmentedControl
        aria-label="Trend metric"
        options={[
          { id: "exports", label: "Exports", dot: "green" },
          { id: "opens", label: "Opens", dot: "blue" },
          { id: "posted", label: "Posted", dot: "purple" },
        ]}
        selectedId={metric}
        onSelect={setMetric}
      />
      <Tabs
        aria-label="Metric"
        items={[
          { id: "exports", label: "Exports" },
          { id: "opens", label: "Opens" },
          { id: "links", label: "Links" },
        ]}
        selectedId={metric}
        onSelect={setMetric}
      />
    </div>
  );
}

function ChipsGroup() {
  const [role, setRole] = React.useState("primary");
  const [platform, setPlatform] = React.useState<"all" | "instagram" | "linkedin">("all");
  return (
    <>
      <div className="dev-ui-sheet__line">
        <Chip>Add a location</Chip>
        <Chip>Make a Facebook version</Chip>
        <Chip disabled>Disabled</Chip>
        <Chip count={12}>Logos</Chip>
      </div>
      <div className="dev-ui-sheet__panel">
        {["primary", "secondary", "accent"].map((r) => (
          <Chip key={r} selected={role === r} onClick={() => setRole(r)}>
            {r[0].toUpperCase() + r.slice(1)}
          </Chip>
        ))}
        <Tag>Primary</Tag>
        <Tag kind="overlay">On media</Tag>
        <DetailTag icon={GlobeIcon} removeLabel="Remove socialpaint.ai/careers">
          socialpaint.ai/careers
        </DetailTag>
        <DetailTag state="sent">Remote</DetailTag>
        <Badge tone="positive">Connected</Badge>
        <Badge tone="active">Active</Badge>
        <Badge tone="neutral">Expired</Badge>
        <Badge tone="error">Failed</Badge>
        <Badge tone="warning">Expiring</Badge>
        <Badge tone="blue">Opens</Badge>
        <Badge tone="purple">Posted</Badge>
        <Badge tone="pink">New</Badge>
        <Badge tone="warm">Hot</Badge>
        <Badge tone="outline">Draft</Badge>
        <Tag kind="outline">Optional</Tag>
        <LibraryColorDot color="rgb(20, 20, 20)" label="Ink" />
        <LibraryColorDot color="rgb(255, 255, 255)" label="Paper" />
        <LibraryColorDot color="rgb(46, 125, 50)" size={24} selected label="Moss, chosen" />
      </div>
      <div className="dev-ui-sheet__line" role="radiogroup" aria-label="Platform">
        {(["all", "instagram", "linkedin"] as const).map((p) => (
          <PlatformChip
            key={p}
            platform={p}
            role="radio"
            aria-checked={platform === p}
            selected={platform === p}
            onClick={() => setPlatform(p)}
          >
            {p === "all" ? "All" : p === "instagram" ? "Instagram" : "LinkedIn"}
          </PlatformChip>
        ))}
        <Tag kind="outline">Draft</Tag>
        <Tag kind="outline" icon={PlusIcon} onClick={() => {}}>
          Location
        </Tag>
      </div>
    </>
  );
}

const NAV = [
  { id: "templates", label: "Library", icon: BrandTemplatesIcon },
  { id: "generate", label: "Generate", icon: GenerateIcon },
  { id: "insights", label: "Insights", icon: InsightsIcon },
];
const RAIL = [
  { id: "workspace", label: "Workspace", icon: BuildingIcon },
  { id: "people", label: "People", icon: UsersIcon },
  { id: "sharing", label: "Sharing", icon: LinkIcon },
];

function NavigationGroup() {
  const [page, setPage] = React.useState("generate");
  const [section, setSection] = React.useState("workspace");
  const [attach, setAttach] = React.useState("photo");
  return (
    <>
      <div className="dev-ui-sheet__panel">
        {[true, false].map((showLabel) => (
          <div
            key={String(showLabel)}
            className={showLabel ? "dev-ui-w-200 dev-ui-sheet__rows" : "dev-ui-sheet__rows"}
          >
            {NAV.map((n) => (
              <NavItem
                key={n.id}
                icon={n.icon}
                selected={page === n.id}
                showLabel={showLabel}
                onClick={() => setPage(n.id)}
              >
                {n.label}
              </NavItem>
            ))}
          </div>
        ))}
        <div className="dev-ui-sheet__stack">
          <Avatar initials="AS" size="lg" label="Acme Studios" />
          <Avatar initials="AS" />
          <Avatar initials="AS" size="sm" />
          <Avatar initials="AS" shape="square" />
        </div>
        <Menu
          trigger={<IconButton variant="ghost" size="sm" icon={MoreIcon} label="More actions" />}
          align="end"
        >
          <MenuLabel>Template</MenuLabel>
          <MenuItem icon={PenIcon}>Rename</MenuItem>
          <MenuItem icon={DocIcon} meta="Optional">
            Details
          </MenuItem>
          <MenuDivider />
          <MenuItem icon={TrashIcon}>Delete</MenuItem>
        </Menu>
        <MenuPanel>
          <MenuLabelStatic>Upload</MenuLabelStatic>
          {["photo", "document", "website"].map((id) => (
            <MenuItemStatic
              key={id}
              icon={id === "photo" ? ImageIcon : id === "document" ? DocIcon : GlobeIcon}
              selected={attach === id}
            >
              {id[0].toUpperCase() + id.slice(1)}
            </MenuItemStatic>
          ))}
        </MenuPanel>
      </div>
      <div className="dev-ui-sheet__line">
        <div className="dev-ui-w-200 dev-ui-sheet__stack">
          {RAIL.map((r) => (
            <SettingsRailItem
              key={r.id}
              icon={r.icon}
              selected={section === r.id}
              onClick={() => setSection(r.id)}
            >
              {r.label}
            </SettingsRailItem>
          ))}
        </div>
        <Tooltip label="Tue, Sep 8" value="56 exports" />
        <Tooltip label="Attach" />
        <Tooltip label="Switch theme" placement="top">
          <IconButton variant="ghost" size="sm" icon={SettingsIcon} label="Hover or Tab to me" />
        </Tooltip>
        <Toast
          message={"Added \u201cCustom 1\u201d"}
          actionLabel="Undo"
          onAction={() => setAttach("photo")}
        />
        <Toast message="Link copied" />
      </div>
      <div className="sp-bar dev-ui-sheet__stack" style={{ width: 640 }}>
        <PageHeader title="Insights" actions={<Button kind="neutral">Export CSV</Button>} />
        <PageHeader
          crumbs={[{ label: "Create templates", onClick: () => {} }, { label: "Event promo" }]}
          badge={<Badge tone="positive">Published</Badge>}
          actions={
            <>
              <IconButton icon={MoreIcon} label="More actions" />
              <Button kind="neutral">Preview as member</Button>
              <Button kind="primary">Edit design</Button>
            </>
          }
        />
        <PageHeader
          crumbs={[
            { label: "Create templates", onClick: () => {} },
            { label: "", pending: true },
          ]}
        />
        <PageHeader
          crumbs={[{ label: "Brand Studio", onClick: () => {} }, { label: "Colors" }]}
          status={
            <SaveStatus
              state="saved"
              message="All changes saved"
              action={
                <Button kind="ghost" size="sm">
                  Undo
                </Button>
              }
            />
          }
        />
        <FooterLinks />
      </div>
    </>
  );
}

function ContainersGroup() {
  const [look, setLook] = React.useState("moss");
  const [size, setSize] = React.useState("instagram");
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <div className="dev-ui-sheet__line">
        <ResultCard
          sizes={[
            { id: "instagram", label: "Instagram" },
            { id: "linkedin", label: "LinkedIn" },
          ]}
          selectedId={size}
          onSelect={setSize}
          meta={size === "instagram" ? "1080 × 1350" : "1200 × 628"}
          art={
            <ResultCardArt ratio={size === "instagram" ? 0.8 : 1.91}>
              <span className="dev-ui-sample-preview" />
            </ResultCardArt>
          }
          onEdit={() => {}}
          editLabel="Edit Now hiring"
          onDownload={() => {}}
          downloadLabel="Download Now hiring"
          caption="We're hiring a Creative Director. The link to apply is in our bio."
          downloadAll={{ label: "Download both", onClick: () => {} }}
          className="dev-ui-w-720"
        />
        <ResultCardSkeleton />
        <div className="dev-ui-sheet__line" role="radiogroup" aria-label="Look">
          {["moss", "lime"].map((id) => (
            <VariationTile
              key={id}
              name={id === "moss" ? "Moss" : "Lime"}
              thumbnail={<span className="dev-ui-sample-thumb" />}
              role="radio"
              aria-checked={look === id}
              selected={look === id}
              onClick={() => setLook(id)}
            />
          ))}
        </div>
      </div>
      <SettingsCard
        title="Workspaces"
        action={
          <Button kind="neutral" onClick={() => setOpen(true)}>
            Open modal
          </Button>
        }
      >
        <div className="dev-ui-sheet__line">
          <Stat label="Created" value="Sep 14, 2026" />
          <Progress value={1 / 3} label="1 of 3 · Reading your job post" />
        </div>
        <ProgressBar value={0.4} label="Importing" />
        <ProgressBar label="Uploading" />
      </SettingsCard>
      <ModalPanel title="Public links" icon={LinkIcon} className="sp-links-dialog">
        <PublicLinksBody
          state="ready"
          links={SAMPLE_LINKS}
          loadError={false}
          onRetryLoad={() => {}}
          busy={false}
          error={null}
          freshUrl={null}
          missingAssets={null}
          onRevoke={() => {}}
          onRegenerate={() => {}}
          onNew={() => {}}
          onEdit={() => {}}
        />
      </ModalPanel>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Public links"
        icon={LinkIcon}
        className="sp-links-dialog"
      >
        <Field label="Headline">
          <Input placeholder="Creative Director" />
        </Field>
      </Modal>
    </>
  );
}

/** Every icon role (docs/design-system/icons.json): Solar Linear at 18 on
 * the 1.5 stroke, and the local glyphs, each named by its role. */
function IconsGroup() {
  const roles = Object.entries(IconSet as Record<string, unknown>).filter(([name]) =>
    name.endsWith("Icon"),
  ) as [string, IconSet.IconComponent][];
  return (
    <div className="dev-ui-sheet__line dev-ui-icons">
      {roles.map(([name, Icon]) => (
        <span key={name} className="dev-ui-icons__cell" title={name}>
          <Icon />
          <span className="t-caption-s">{name.replace(/Icon$/, "")}</span>
        </span>
      ))}
    </div>
  );
}

/** Each logo placement at the size it ships: the lockup (the sidebar at
 * 22.18, sign-in and onboarding at 24), the closed sidebar's mark (20), the
 * mark at Generate's byline (20), the public footer (16) and the link page
 * preview (12), and the favicon. */
function LogoGroup() {
  return (
    <>
      <div className="dev-ui-sheet__line">
        <BrandLockup height={22.18} />
        <BrandLockup height={24} />
        <BrandLockupMark size={20} />
      </div>
      <div className="dev-ui-sheet__line">
        <BrandMark width={20} />
        <BrandMark width={16} />
        <BrandMark width={12} />
        <img src={faviconUrl} width={32} height={32} alt="Favicon" />
      </div>
    </>
  );
}
