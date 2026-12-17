import type { DownloadSource, Episode, Season, TitleItem } from "./types";
import { uid } from "./utils";

const now = Date.now();
const weekly = { enabled: false, weekday: 0, time: "20:00", leadMinutes: 15 };

export const seedTitles: TitleItem[] = [
  {
    id: "starter-frieren", name: "فریرن؛ فراتر از پایان سفر", originalName: "Sousou no Frieren", type: "anime", year: 2023,
    genres: ["فانتزی", "ماجراجویی", "درام"], description: "پس از شکست پادشاه اهریمن، جادوگری elf با عمرِ بلند، معنای پیوندها و گذر زمان را در سفری تازه مرور می‌کند.", caution: "ریتم آرام و فضای melancholic؛ برخی نبردهای فانتزی و مرگ شخصیت‌ها.", rating: undefined, status: "planned", broadcast: "completed", accent: "#8cb8a5", favorite: false, weekly: { ...weekly, weekday: 5 }, createdAt: now, updatedAt: now, seeded: true,
  },
  {
    id: "starter-shogun", name: "شوگون", originalName: "Shōgun", type: "series", year: 2024,
    genres: ["تاریخی", "درام", "سیاسی"], description: "دریانوردی انگلیسی در ژاپن قرن هفدهم، میان بازی قدرت دایمیوها و ترجمانی که سرنوشتش را تغییر می‌دهد گرفتار می‌شود.", caution: "خشونت شدید، صحنه‌های خودکشی و محتوای مناسب بزرگسالان.", status: "planned", broadcast: "completed", accent: "#b66a50", favorite: false, weekly: { ...weekly, weekday: 2 }, createdAt: now - 1, updatedAt: now, seeded: true,
  },
  {
    id: "starter-dark", name: "تاریکی", originalName: "Dark", type: "series", year: 2017,
    genres: ["معمایی", "علمی‌تخیلی", "هیجانی"], description: "ناپدیدشدن کودکی در شهر کوچک ویندن، رازهای چهار خانواده و پیوندهای زمانی میان سه نسل را آشکار می‌کند.", caution: "فضای دلتنگ و گیج‌کننده، خشونت و برخی صحنه‌های ناراحت‌کننده.", status: "planned", broadcast: "completed", accent: "#547885", favorite: false, weekly, createdAt: now - 2, updatedAt: now, seeded: true,
  },
  {
    id: "starter-vinland", name: "حماسه وینلند", originalName: "Vinland Saga", type: "anime", year: 2019,
    genres: ["اکشن", "تاریخی", "درام"], description: "تورفین در آتش انتقام بزرگ می‌شود؛ روایتی درباره جنگ وایکینگ‌ها، بردگی و جست‌وجوی سرزمینی بدون خشونت.", caution: "خشونت جنگی شدید، خون‌ریزی و مضامین برده‌داری.", status: "planned", broadcast: "completed", accent: "#a18d64", favorite: false, weekly, createdAt: now - 3, updatedAt: now, seeded: true,
  },
  {
    id: "starter-past-lives", name: "زندگی‌های گذشته", originalName: "Past Lives", type: "movie", year: 2023,
    genres: ["عاشقانه", "درام"], description: "دو دوست کودکی پس از دو دهه در نیویورک دوباره یکدیگر را می‌بینند و با انتخاب‌ها، سرنوشت و رابطه‌ای که می‌توانست باشد روبه‌رو می‌شوند.", caution: "درام آرام و احساسی؛ بدون خشونت چشمگیر.", status: "planned", broadcast: "completed", accent: "#7696b7", favorite: false, weekly, createdAt: now - 4, updatedAt: now, seeded: true,
  },
  {
    id: "starter-perfect-days", name: "روزهای کامل", originalName: "Perfect Days", type: "movie", year: 2023,
    genres: ["درام", "زندگی روزمره"], description: "روزهای ساده‌ی نظافت‌کاری در توکیو، با موسیقی، کتاب، درختان و لحظه‌های کوچکی که زیبایی زندگی را آشکار می‌کنند.", caution: "روایت بسیار آرام و تأمل‌برانگیز.", status: "planned", broadcast: "completed", accent: "#79966a", favorite: false, weekly, createdAt: now - 5, updatedAt: now, seeded: true,
  },
  {
    id: "starter-heron", name: "پسربچه و مرغ ماهی‌خوار", originalName: "The Boy and the Heron", type: "movie", year: 2023,
    genres: ["انیمیشن", "فانتزی", "ماجراجویی"], description: "پسری در جریان جنگ و پس از از دست دادن مادرش، با مرغ ماهی‌خواری مرموز وارد جهانی میان زندگی و مرگ می‌شود.", caution: "برخی تصاویر فانتزی دلهره‌آور و مضمون سوگ.", status: "planned", broadcast: "completed", accent: "#5b9da0", favorite: false, weekly, createdAt: now - 6, updatedAt: now, seeded: true,
  },
  {
    id: "starter-one-piece", name: "ون پیس", originalName: "One Piece", type: "anime", year: 1999,
    genres: ["ماجراجویی", "اکشن", "کمدی"], description: "مونکی دی. لوفی و خدمه‌ی کلاه‌حصیری در دریای بزرگ به دنبال گنج افسانه‌ای ون پیس و رؤیای شخصی هر عضو سفر می‌کنند.", caution: "خشونت فانتزی و برخی صحنه‌های احساسی؛ مجموعه‌ای بسیار بلند.", status: "planned", broadcast: "airing", accent: "#d39a52", favorite: false, weekly: { enabled: true, weekday: 6, time: "10:00", leadMinutes: 15 }, createdAt: now - 6, updatedAt: now, seeded: true,
  },
  {
    id: "starter-arcane", name: "ارکین", originalName: "Arcane", type: "series", year: 2021,
    genres: ["انیمیشن", "اکشن", "فانتزی"], description: "در شکاف میان پیلتوور ثروتمند و زائون محروم، سرنوشت دو خواهر و اختراعی خطرناک به هم گره می‌خورد.", caution: "خشونت، مصرف مواد و فضای تاریک؛ مناسب نوجوانان بزرگ‌تر و بزرگسالان.", status: "planned", broadcast: "completed", accent: "#7869a9", favorite: false, weekly, createdAt: now - 7, updatedAt: now, seeded: true,
  },
];

const makeEpisodes = (titleId: string, seasonId: string | undefined, names: string[], duration = 1440): Episode[] => names.map((name, i) => ({
  id: uid(), titleId, seasonId, number: i + 1, name, durationSec: duration, watchedSec: 0, status: "unwatched", notes: "",
}));

export const seedSeasons: Season[] = [
  { id: "season-frieren-1", titleId: "starter-frieren", number: 1, name: "فصل اول" },
  { id: "season-shogun-1", titleId: "starter-shogun", number: 1, name: "فصل اول" },
  { id: "season-dark-1", titleId: "starter-dark", number: 1, name: "فصل اول" },
  { id: "season-vinland-1", titleId: "starter-vinland", number: 1, name: "فصل اول" },
  { id: "season-arcane-1", titleId: "starter-arcane", number: 1, name: "فصل اول" },
];

export const seedEpisodes: Episode[] = [
  ...makeEpisodes("starter-frieren", "season-frieren-1", ["پایان ماجراجویی", "لزوماً جادو نیست...", "جادوهای کشت‌زار", "سرزمین ارواح", "ارواح مردگان", "قهرمان روستا", "مانند یک قصه‌ی پری", "فریرن کُشنده‌ی ارتش"], 1500),
  ...makeEpisodes("starter-shogun", "season-shogun-1", ["آنجین", "خادمان دو ارباب", "فردا فرداست", "تاج هشت‌پاره", "شکستن نی‌زرین", "بانوان جهان ویلو", "چوبی برای زمان کشتن", "پرتی بزرگ", "افسون‌گری", "رویای یک رویا"], 3600),
  ...makeEpisodes("starter-dark", "season-dark-1", ["رازها", "دروغ‌ها", "گذشته و حال", "زندگی‌های دوگانه", "حقایق", "جهان سی‌سی", "میان دو جهان", "آن‌چه کاشی، به دست می‌آوری", "همه‌چیز اکنون است", "آلفا و امگا"], 3000),
  ...makeEpisodes("starter-vinland", "season-vinland-1", ["دریانورد در دریای شمال", "شمشیر", "ترول", "یک جنگجوی واقعی", "کلکسیون ترول", "سفر آغاز می‌شود", "اهل شمال", "فراتر از دریای طوفانی"], 1440),
  ...makeEpisodes("starter-arcane", "season-arcane-1", ["به بازی‌های خشن خوش آمدید", "بعضی رازها بهتر است پنهان بمانند", "خشونت پایه‌ای لازم برای تغییر", "پیشرفت شاد باش!", "همه می‌خواهند دشمن من باشند", "وقتی این دیوارها فرو می‌ریزند", "پسر کوچک", "نفت و آب", "هیولاهایی که ساخته‌ای"], 2400),
  ...makeEpisodes("starter-past-lives", undefined, ["زندگی‌های گذشته"], 6360),
  ...makeEpisodes("starter-perfect-days", undefined, ["روزهای کامل"], 7440),
  ...makeEpisodes("starter-heron", undefined, ["پسربچه و مرغ ماهی‌خوار"], 7440),
];

export const seedSources: DownloadSource[] = [
  { id: uid(), name: "آرشیو اینترنت", url: "https://archive.org/details/movies", category: "آرشیو قانونی", notes: "فیلم‌های مالکیت عمومی و آرشیوی؛ پیش از ذخیره، وضعیت حق انتشار را بررسی کنید.", favorite: true, createdAt: now },
  { id: uid(), name: "فیلیمو", url: "https://www.filimo.com", category: "سرویس تماشا", notes: "مرجع اشتراکی فیلم و سریال فارسی‌زبان.", favorite: false, createdAt: now },
  { id: uid(), name: "نماوا", url: "https://www.namava.ir", category: "سرویس تماشا", notes: "برای بررسی موجود بودن عنوان و نسخه‌ی دوبله یا زیرنویس.", favorite: false, createdAt: now },
  { id: uid(), name: "Crunchyroll", url: "https://www.crunchyroll.com", category: "انیمه", notes: "پخش رسمی انیمه؛ دسترسی بسته به منطقه متفاوت است.", favorite: false, createdAt: now },
  { id: uid(), name: "JustWatch", url: "https://www.justwatch.com", category: "جست‌وجوی پخش", notes: "پیدا کردن سرویس قانونی پخش هر عنوان در کشور انتخاب‌شده.", favorite: true, createdAt: now },
];
