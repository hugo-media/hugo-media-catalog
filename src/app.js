import {photoCaption,conditionNotice,deviceEvidence,feedbackLink,warrantyKind} from './trust.js';
import {buyingInfo,watchControls,showDrops,toggleWatch} from './buying.js';
import {zoomPhoto,priceFeedback,imageLoading} from './gestures.js';
import {mobileInterface,tabMemory,glyph} from './mobile-shop.js';
import {makeReference,mountSales} from "./sales-trial.js";
import {evidenceKeys} from './value.js';
import {setupShop,passport,inspections} from './shop-tools.js';
import { matchesProductSearch, plainDescription } from './catalog-content.js';
import {renderDeviceSelector,renderDeviceFields,deviceSpecRows,localizedSpecValue,resolveDeviceType,deviceFieldSnapshot,switchDeviceValues,deviceProfile,deviceFieldLabel,deviceTypeLabel,CONSOLE_BRANDS,CONSOLE_CHOICES} from './device-fields.js';
import { productPath, catalogPath, pagePath, categories, labels, APPLE_CATEGORY, catalogNavIds, matchesCatalogCategory, catalogSeoPage, visibleSeoContent } from './seo-core.js';
import { updateSeo, currentRoute } from './seo-client.js';
import { adminUpgrades, configPanel, productDraft, orderChoices } from './configurator.js';
import { configuration, warsawDateTimeToUtc, utcToWarsawDateTime } from './core.js';
import { dailyPicksActive, picksExpiryPreset, validatePicksExpiry, watchPicksExpiry } from './daily-picks.js';
import { safeSearch, startFunnel } from './insights-core.js';
import { validateAnalyticsDates, presetAnalyticsDates, analyticsBuckets, dailyAnalytics, analyticsDateLabel, analyticsPeriodLabel } from './analytics-core.js';
import { renderAnalyticsOverview, ANALYTICS_TREND_KEYS } from './analytics-chart.js';
import { mountHomeSpotlight } from './home-spotlight.js';
import { createAdminCatalog } from './admin-catalog.js';
import { createStorefront, normalizedSpec, specLabel, filterValues, displayBrand, matchesAvailability, catalogSort, comparisonSelection, comparisonRows, productMediaAction } from "./storefront.js";
import { createEnhancements } from "./enhancements.js";
import * as db from "./data.js";
import {
  availabilityRequestText,
  orderText,
  telegramLink,
  normalizeTelegramPost,
  reconcileCart,
  MAX_IMAGES,
  MAX_DISCOUNT_PERCENT,
  discountPercent,
  configuredDiscountPercent,
  discountBadge,
  fixedSalePrice,
  effectivePrice,
  extraStorageLabel,
  csv,
  PURPOSES,
  BENEFITS,
  BUNDLES,
  bundleLabel,
  warsawDate,
} from "./core.js";

(() => {
  const root = document.getElementById("hugo-preview");
  const q = (s) => root.querySelector(s);
  const all = (s) => [...root.querySelectorAll(s)];
  const mobile = mobileInterface(root);
  const tabs = tabMemory();
  let searchTab = false;
  function section(){
    return view==='catalog' ? filters.saved?'saved':searchTab?'search':'catalog' : view;
  }
  function rememberTab(){
    tabs.save(section(),{cat,search,sort,filters,scroll:window.scrollY});
  }
  function openTab(key){
    const same=key===section();
    if(!same){
      savePublicHistory();
      const page=tabs.read(key);
      view=['search','saved'].includes(key)?'catalog':key;
      searchTab=key==='search';
      ({cat,search,sort,filters}=page);
      q('#hp-search').value=search;
      catalogScroll=page.scroll;
      history.pushState(null,'',pagePath({lang,view,cat}));
      if(key==='catalog')recordEvent('catalog_click',null,'catalog');
      render();
      window.scrollTo(0,page.scroll);
      savePublicHistory();
      mobile.transition();
      if(key==='cart')run(async()=>{
        await refresh();
        if(view==='cart')render();
      });
    }else if(key!=='search'){
      window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
    }
    if(key==='search'){
      root.classList.remove('hm-hide-head');
      q('.hp-header').classList.add('hm-expanded');
      q('#hp-search').focus({preventScroll:true});
    }
  }
  let mobileOrderObserver = null;
  let cleanupHomeSpotlight = () => {};
  let cleanupPicksExpiry = () => {};
  function updateCategoryScroll() {
    const nav=q('#hp-categories');
    if(!nav) return;
    nav.classList.toggle('hm-nav-scrollable',nav.scrollWidth>nav.clientWidth+1);
    nav.classList.toggle('hm-nav-at-start',nav.scrollLeft<=1);
    nav.classList.toggle('hm-nav-at-end',nav.scrollLeft+nav.clientWidth>=nav.scrollWidth-1);
  }
  q('#hp-categories')?.addEventListener('scroll',updateCategoryScroll,{passive:true});
  window.addEventListener('resize',updateCategoryScroll);
  const dict = {
    uk: {
      catalog: "Каталог",
      admin: "Адмінка",
      demo: "Інтерактивний макет · демотовари",
      search: "Яку техніку шукаєш?",
      selection: "Мій вибір",
      tagline: "Техніка під твої задачі",
      title: "Знайди свою техніку.",
      subtitle: "Обирай за бюджетом. Порівнюй характеристики.",
      ask: "Потрібна порада?",
      all: "Усі товари",
      categories: [
        "Ноутбуки",
        "Телефони",
        "Планшети",
        "Навушники та аудіо",
        "Смартгодинники",
        "Монітори",
        "Смартдевайси",
        "Ігрові консолі",
      ],
      filters: "Фільтри",
      price: "Ціна, zł",
      brand: "Бренд",
      cpu: "Процесор",
      ram: "Оперативна пам’ять",
      ssd: "Накопичувач",
      extraStorage: "Додатковий накопичувач",
      extraStorageNone: "Немає",
      extraStorageType: "Тип додаткового диска",
      extraStorageCapacity: "Об’єм додаткового накопичувача",
      extraStorageUnit: "Одиниця виміру",
      extraStorageHelp: "Наприклад: 700 GB або 1 TB.",
      gpu: "Графіка",
      any: "Усі",
      reset: "Скинути фільтри",
      newest: "Спочатку нові",
      cheap: "Від дешевих",
      expensive: "Від дорогих",
      results: "товарів",
      photo: "Місце для твого фото",
      demoTag: "Демо",
      detail: "Детальніше",
      add: "Додати до вибору",
      added: "У твоєму списку",
      empty: "За цими фільтрами товарів немає.",
      back: "Назад до каталогу",
      spec: "Характеристики",
      condition: "Стан",
      stateValue: "Уточнюється",
      warranty: "Гарантія",
      unknown: "Буде вказано",
      screen: "Екран",
      description: "Опис",
      detailNote:
        "Приклад картки. Фото, стан, гарантію й актуальну наявність заповнимо перед запуском.",
      cartTitle: "Твій вибір",
      cartSub: "Один список — одне повідомлення.",
      total: "Разом",
      request: "Написати в Telegram",
      copy: "Скопіювати текст",
      copied: "Текст скопійовано.",
      copyFallback: "Виділи та скопіюй текст у полі вище.",
      cartNote:
        "Відкриється чат із підготовленим текстом. Натисни «Надіслати» у Telegram.",
      demoCart:
        "Це демотовари. Текст заявки доступний для перегляду; відправлення увімкнемо для актуального асортименту.",
      cartEmpty: "Твій список поки порожній.",
      continue: "Обрати товари",
      remove: "Прибрати",
      manage: "Керування товарами",
      manageSub: "Ціна, фото й наявність — в одному місці.",
      newProduct: "Додати товар",
      edit: "Редагувати",
      duplicate: "Дублювати",
      delete: "Видалити",
      confirmDelete: "Видалити цей демотовар?",
      statuses: ["У наявності", "Заброньовано", "Розпродано", "Чернетка", "Немає в наявності", "Очікується"],
      adminNote:
        "Демо адмінки. Зміни діють лише в цьому макеті й зникнуть після перезавантаження. Захищений вхід через Supabase підключимо окремо.",
      save: "Зберегти",
      cancel: "Скасувати",
      name: "Назва товару",
      category: "Категорія",
      status: "Статус",
      photos: "Фото пристрою",
      photoHint: "До 5 фото, до 5 МБ кожне. Перше — головне.",
      descUk: "Опис українською",
      descPl: "Опис польською",
      model: "Модель / серія процесора",
      memory: "Пам’ять, ГБ",
      diagonal: "Діагональ, дюйми",
      type: "Тип / підключення",
      resolution: "Роздільність",
      hz: "Частота, Гц",
      saved: "Збережено в макеті.",
      min: "Від",
      max: "До",
      requestText: "Вітаю! Цікавлять ці товари:",
      demoRequest: "ДЕМО — НЕ ЗАМОВЛЕННЯ",
      battery: "Стан батареї",
      os: "Система",
      imageError: "Вибери до 5 зображень JPEG, PNG або WebP, до 5 МБ кожне.",
    },
    pl: {
      catalog: "Katalog",
      admin: "Panel admina",
      demo: "Interaktywny projekt · produkty demo",
      search: "Jakiego sprzętu szukasz?",
      selection: "Mój wybór",
      tagline: "Sprzęt do Twoich zadań",
      title: "Znajdź swój sprzęt.",
      subtitle: "Wybierz budżet. Porównaj parametry.",
      ask: "Potrzebujesz porady?",
      all: "Wszystkie",
      categories: [
        "Laptopy",
        "Telefony",
        "Tablety",
        "Słuchawki i audio",
        "Smartwatche",
        "Monitory",
        "Smart gadżety",
        "Konsole do gier",
      ],
      filters: "Filtry",
      price: "Cena, zł",
      brand: "Marka",
      cpu: "Procesor",
      ram: "Pamięć RAM",
      ssd: "Dysk",
      extraStorage: "Dodatkowy dysk",
      extraStorageNone: "Brak",
      extraStorageType: "Typ dodatkowego dysku",
      extraStorageCapacity: "Pojemność dodatkowego dysku",
      extraStorageUnit: "Jednostka pojemności",
      extraStorageHelp: "Przykład: 700 GB lub 1 TB.",
      gpu: "Grafika",
      any: "Wszystkie",
      reset: "Wyczyść filtry",
      newest: "Najnowsze",
      cheap: "Cena rosnąco",
      expensive: "Cena malejąco",
      results: "produktów",
      photo: "Miejsce na Twoje zdjęcie",
      demoTag: "Demo",
      detail: "Szczegóły",
      add: "Dodaj do wyboru",
      added: "Na Twojej liście",
      empty: "Brak produktów dla wybranych filtrów.",
      back: "Wróć do katalogu",
      spec: "Specyfikacja",
      condition: "Stan",
      stateValue: "Do uzupełnienia",
      warranty: "Gwarancja",
      unknown: "Do uzupełnienia",
      screen: "Ekran",
      description: "Opis",
      detailNote:
        "Przykładowa karta. Zdjęcia, stan, gwarancję i dostępność uzupełnimy przed uruchomieniem.",
      cartTitle: "Twój wybór",
      cartSub: "Jedna lista — jedna wiadomość.",
      total: "Razem",
      request: "Napisz w Telegramie",
      copy: "Kopiuj wiadomość",
      copied: "Wiadomość skopiowana.",
      copyFallback: "Zaznacz i skopiuj tekst z pola powyżej.",
      cartNote:
        "Otworzy się czat z gotowym tekstem. Naciśnij „Wyślij” w Telegramie.",
      demoCart:
        "To produkty demo. Możesz sprawdzić wiadomość; wysyłkę włączymy dla aktualnej oferty.",
      cartEmpty: "Twoja lista jest pusta.",
      continue: "Wybierz produkty",
      remove: "Usuń z listy",
      manage: "Zarządzanie produktami",
      manageSub: "Cena, zdjęcia i dostępność w jednym miejscu.",
      newProduct: "Dodaj produkt",
      edit: "Edytuj",
      duplicate: "Duplikuj",
      delete: "Usuń",
      confirmDelete: "Usunąć ten produkt demo?",
      statuses: ["Dostępny", "Zarezerwowany", "Wyprzedany", "Szkic", "Brak w magazynie", "Oczekuje na dostawę"],
      adminNote:
        "Panel demonstracyjny. Zmiany działają tylko w tym projekcie i znikną po odświeżeniu. Bezpieczne logowanie przez Supabase podłączymy osobno.",
      save: "Zapisz",
      cancel: "Anuluj",
      name: "Nazwa produktu",
      category: "Kategoria",
      status: "Status",
      photos: "Zdjęcia urządzenia",
      photoHint: "Do 5 zdjęć, maks. 5 MB każde. Pierwsze — główne.",
      descUk: "Opis po ukraińsku",
      descPl: "Opis po polsku",
      model: "Model / seria procesora",
      memory: "Pamięć, GB",
      diagonal: "Przekątna, cale",
      type: "Typ / łączność",
      resolution: "Rozdzielczość",
      hz: "Odświeżanie, Hz",
      saved: "Zapisano w projekcie.",
      min: "Od",
      max: "Do",
      requestText: "Dzień dobry! Interesują mnie te produkty:",
      demoRequest: "DEMO — NIE ZAMÓWIENIE",
      battery: "Stan baterii",
      os: "System",
      imageError: "Wybierz do 5 zdjęć JPEG, PNG lub WebP, maks. 5 MB każde.",
    },
  };
  const production = {
    uk: {
      demo: "",
      photo: "Фото ще не додано",
      demoTag: "",
      adminNote:
        "Товари та фото зберігаються в базі. Видалення товару незворотне; для проданих пристроїв використовуй статус «Продано».",
      detailNote: "Наявність і умови доставки підтверджуємо в Telegram.",
      demoCart: "Наявність підтвердимо після отримання повідомлення.",
      photoHint:
        "До 8 фото, до 10 МБ кожне. Знімки автоматично стискаються. Перше фото — головне.",
      imageError: "Вибери JPEG, PNG або WebP: до 8 фото, до 10 МБ кожне.",
      confirmDelete:
        "Видалити товар назавжди? Краще позначити проданим, якщо він потрібен в історії.",
      login: "Вхід адміністратора",
      email: "Електронна пошта",
      password: "Пароль",
      signin: "Увійти",
      signout: "Вийти",
      notAdmin: "Цей обліковий запис не має прав адміністратора.",
      error: "Не вдалося виконати дію. Перевір підключення та повтори.",
      authError: "Не вдалося увійти. Перевір email і пароль.",
      loading: "Завантаження каталогу…",
      unconfigured:
        "Каталог готується до відкриття. З питань товарів напиши @HGM_Manager.",
      loadError: "Не вдалося завантажити каталог.",
      retry: "Повторити",
      saved: "Збережено.",
      validation: "Перевір назву, бренд, ціну та характеристики.",
      share: "Скопіювати посилання",
      allStatus: "Усі статуси",
      empty: "Товарів за цими умовами поки немає.",
      newProduct: "Додати товар",
      mainPhoto: "Зробити головним",
      generation: "Покоління / серія",
      sim: "SIM / eSIM",
      gps: "GPS",
      lte: "LTE",
      compatibility: "Сумісність",
      noise: "Шумозаглушення",
      stale: "Список оновлено: деякі товари вже недоступні.",
      abandon: "Вийти з редагування? Незбережені зміни буде втрачено.",
    },
    pl: {
      demo: "",
      photo: "Zdjęcie wkrótce",
      demoTag: "",
      adminNote:
        "Produkty i zdjęcia są zapisywane w bazie. Usunięcie jest nieodwracalne; dla sprzedanych urządzeń używaj statusu „Sprzedany”.",
      detailNote: "Dostępność i dostawę potwierdzimy w Telegramie.",
      demoCart: "Dostępność potwierdzimy po otrzymaniu wiadomości.",
      photoHint:
        "Do 8 zdjęć, maks. 10 MB każde. Zdjęcia są kompresowane. Pierwsze zdjęcie — główne.",
      imageError: "Wybierz JPEG, PNG lub WebP: do 8 zdjęć, maks. 10 MB każde.",
      confirmDelete:
        "Usunąć produkt na stałe? Aby zachować historię, oznacz go jako sprzedany.",
      login: "Logowanie administratora",
      email: "Adres e-mail",
      password: "Hasło",
      signin: "Zaloguj się",
      signout: "Wyloguj się",
      notAdmin: "To konto nie ma uprawnień administratora.",
      error:
        "Nie udało się wykonać operacji. Sprawdź połączenie i spróbuj ponownie.",
      authError: "Nie udało się zalogować. Sprawdź e-mail i hasło.",
      loading: "Ładowanie katalogu…",
      unconfigured:
        "Przygotowujemy katalog. W sprawie sprzętu napisz do @HGM_Manager.",
      loadError: "Nie udało się załadować katalogu.",
      retry: "Spróbuj ponownie",
      saved: "Zapisano.",
      validation: "Sprawdź nazwę, markę, cenę i parametry.",
      share: "Kopiuj link",
      allStatus: "Wszystkie statusy",
      empty: "Brak produktów dla wybranych warunków.",
      newProduct: "Dodaj produkt",
      mainPhoto: "Ustaw jako główne",
      generation: "Generacja / seria",
      sim: "SIM / eSIM",
      gps: "GPS",
      lte: "LTE",
      compatibility: "Kompatybilność",
      noise: "Redukcja hałasu",
      stale: "Lista zaktualizowana: niektóre produkty są niedostępne.",
      abandon: "Opuścić edycję? Niezapisane zmiany zostaną utracone.",
    },
  };
  Object.assign(dict.uk, production.uk);
  Object.assign(dict.pl, production.pl);
  Object.assign(dict.uk, {
    backToAdmin: "← До адмінки",
    setPassword: "Задай пароль адміністратора",
    changePassword: "Змінити пароль адміністратора",
    newPassword: "Новий пароль",
    savePassword: "Зберегти пароль",
    passwordSaved: "Пароль збережено. Тепер можеш керувати товарами.",
    passwordHint: "Щонайменше 8 символів.",
  });
  Object.assign(dict.pl, {
    backToAdmin: "← Do panelu admina",
    setPassword: "Ustaw hasło administratora",
    changePassword: "Zmień hasło administratora",
    newPassword: "Nowe hasło",
    savePassword: "Zapisz hasło",
    passwordSaved: "Hasło zapisane. Możesz zarządzać produktami.",
    passwordHint: "Co najmniej 8 znaków.",
  });
  Object.assign(dict.uk, {
    basicInfo: "Основне",
    mediaInfo: "Фото й опис",
    catalogTrust: "Перевірена техніка · Доставка по Польщі та Європі",
    closeFilters: "Закрити фільтри",
  });
  Object.assign(dict.pl, {
    basicInfo: "Podstawowe",
    mediaInfo: "Zdjęcia i opis",
    catalogTrust: "Sprawdzony sprzęt · Dostawa w Polsce i Europie",
    closeFilters: "Zamknij filtry",
  });
  Object.assign(dict.uk, {
    homeTitle: "Техніка, яку перевірили.",
    homeSub:
      "Ноутбуки, телефони та гаджети з гарантією. Допоможемо підібрати модель під твої задачі й бюджет.",
    browseCatalog: "Перейти до каталогу",
    popularCategories: "Популярні категорії",
    latestProducts: "Нові надходження",
    viewAll: "Дивитися всі",
    checkedTech: "Перевірена техніка",
    checkedTechSub: "Перевіряємо пристрій перед продажем",
    warrantyBenefit: "Гарантія до 12 місяців",
    warrantyBenefitSub: "Умови гарантії вказані в картці товару",
    deliveryBenefit: "Доставка по Європі",
    deliveryBenefitSub: "InPost, DPD та інші служби доставки",
    telegramHelp: "Не знаєш, що обрати?",
    telegramHelpSub: "Напиши нам — підберемо техніку під твій бюджет.",
    writeTelegram: "Написати в Telegram",
    available: "доступно",
  });
  Object.assign(dict.pl, {
    homeTitle: "Sprawdzony sprzęt. Dobry wybór.",
    homeSub:
      "Laptopy, telefony i urządzenia z gwarancją. Pomożemy dobrać model do Twoich potrzeb i budżetu.",
    browseCatalog: "Przejdź do katalogu",
    popularCategories: "Popularne kategorie",
    latestProducts: "Nowości",
    viewAll: "Zobacz wszystkie",
    checkedTech: "Sprawdzony sprzęt",
    checkedTechSub: "Każde urządzenie sprawdzamy przed sprzedażą",
    warrantyBenefit: "Gwarancja do 12 miesięcy",
    warrantyBenefitSub: "Warunki gwarancji znajdziesz przy produkcie",
    deliveryBenefit: "Dostawa w Europie",
    deliveryBenefitSub: "InPost, DPD i inne firmy kurierskie",
    telegramHelp: "Nie wiesz, co wybrać?",
    telegramHelpSub: "Napisz do nas — dobierzemy sprzęt do Twojego budżetu.",
    writeTelegram: "Napisz w Telegramie",
    available: "dostępne",
  });
  Object.assign(dict.uk, {
    heroEyebrow: "Перевірена техніка з Європи",
    heroTitle: "Надійний ноутбук без переплати.",
    heroSub:
      "Живі фото, чесні характеристики та гарантія. Обирай сам або напиши — підберемо найкращий варіант під бюджет.",
    heroPick: "Вибір HUGO",
    heroFrom: "від",
    heroView: "Дивитися модель",
    shopNow: "Обрати ноутбук",
    inStockNow: "У наявності зараз",
    bestChoice: "Бестселери",
    bestChoiceSub: "Моделі, які найчастіше обирають для роботи й навчання.",
    saleOffers: "Вигідні пропозиції",
    saleOffersSub: "Перевірена техніка зі знижкою — поки є в наявності.",
    newArrivalsSub: "Свіжі моделі, які щойно з’явилися в каталозі.",
    verifiedLabel: "Перевірено HUGO",
    realPhotos: "Реальні фото товару",
    cardDetails: "Переглянути",
    cardOrder: "Замовити",
    seeTelegram: "Живі фото й відео в Telegram",
  });
  Object.assign(dict.pl, {
    heroEyebrow: "Sprawdzony sprzęt z Europy",
    heroTitle: "Pewny laptop bez przepłacania.",
    heroSub:
      "Realne zdjęcia, uczciwa specyfikacja i gwarancja. Wybierz sam lub napisz — dobierzemy najlepszy model do budżetu.",
    heroPick: "Wybór HUGO",
    heroFrom: "od",
    heroView: "Zobacz model",
    shopNow: "Wybierz laptop",
    inStockNow: "Dostępne teraz",
    bestChoice: "Bestsellery",
    bestChoiceSub: "Modele najczęściej wybierane do pracy i nauki.",
    saleOffers: "Najlepsze okazje",
    saleOffersSub: "Sprawdzony sprzęt z rabatem — do wyczerpania zapasów.",
    newArrivalsSub: "Świeże modele, które właśnie pojawiły się w katalogu.",
    verifiedLabel: "Sprawdzone przez HUGO",
    realPhotos: "Realne zdjęcia produktu",
    cardDetails: "Zobacz",
    cardOrder: "Zamów",
    seeTelegram: "Realne zdjęcia i filmy w Telegramie",
  });
  Object.assign(dict.uk, {
    productPhoto: "Фото конкретного пристрою",
    configuration: "Параметри пристрою",
    buyPanelTitle: "Готовий до замовлення",
    buyPanelSub: "Напиши в Telegram — підтвердимо наявність, стан і доставку.",
    secureDeal: "Перевірений перед продажем",
    fastContact: "Швидка відповідь у Telegram",
    specTitle: "Повні характеристики",
    aboutDevice: "Про цей пристрій",
  });
  Object.assign(dict.pl, {
    productPhoto: "Zdjęcie konkretnego urządzenia",
    configuration: "Konfiguracja",
    buyPanelTitle: "Gotowy do zamówienia",
    buyPanelSub:
      "Napisz w Telegramie — potwierdzimy dostępność, stan i dostawę.",
    secureDeal: "Sprawdzony przed sprzedażą",
    fastContact: "Szybka odpowiedź w Telegramie",
    specTitle: "Pełna specyfikacja",
    aboutDevice: "O tym urządzeniu",
  });
  Object.assign(dict.uk, {
    newArrival: "Нове надходження",
    markNewArrival: "Позначити як нове надходження",
    bestseller: "Бестселер",
    markBestseller: "Позначити як бестселер",
    discount: "Знижка, %",
    noDiscount: "Без знижки",
    discountResult: "Ціна після знижки",
    discountSaving: "економія",
    discountRounding: "округлено до цілого zł",
    discountPriceHint: "Вкажи ціну, щоб побачити результат.",
    discountRangeHint: "Вкажи знижку від 0 до 99%.",
    yes: "Так",
    no: "Ні",
    regularPrice: "Звичайна ціна",
  });
  Object.assign(dict.pl, {
    newArrival: "Nowość",
    markNewArrival: "Oznacz jako nowość",
    bestseller: "Bestseller",
    markBestseller: "Oznacz jako bestseller",
    discount: "Rabat, %",
    noDiscount: "Bez rabatu",
    discountResult: "Cena po rabacie",
    discountSaving: "oszczędzasz",
    discountRounding: "zaokrąglono do pełnych zł",
    discountPriceHint: "Podaj cenę, aby zobaczyć wynik.",
    discountRangeHint: "Podaj rabat od 0 do 99%.",
    yes: "Tak",
    no: "Nie",
    regularPrice: "Cena regularna",
  });
  Object.assign(dict.uk, {
    orderNow: "Замовити",
    telegramMedia: "Живий огляд у Telegram",
    telegramPost: "Посилання на допис у Telegram",
    telegramPostHint:
      "Можна вставити повне посилання або t.me/h_m_g_pl/123. Воно автоматично буде виправлене. Порожнє поле відкриває канал.",
  });
  Object.assign(dict.pl, {
    orderNow: "Zamów",
    telegramMedia: "Realna prezentacja w Telegramie",
    telegramPost: "Link do posta w Telegramie",
    telegramPostHint:
      "Możesz wkleić pełny link lub t.me/h_m_g_pl/123. Zostanie poprawiony automatycznie. Puste pole otworzy kanał.",
  });
  Object.assign(dict.uk, {
    analytics: "Статистика",
    productsTab: "Товари",
    analyticsTitle: "Статистика сайту",
    analyticsSub: "Відвідування та дії покупців без збору особистих даних.",
    views: "Перегляди",
    visitors: "Унікальні відвідувачі",
    productViews: "Перегляди товарів",
    telegramClicks: "Переходи в Telegram",
    channelClicks: "Кліки в Telegram-канал",
    contactClicks: "Кліки в особисті повідомлення",
    productTelegramClicks: "Переходи до оглядів товарів",
    funnelConversion: "Конверсія /start → канал",
    cartAdds: "Додавання у вибір",
    topProducts: "Найпопулярніші товари",
    trafficSources: "Джерела переходів",
    devices: "Пристрої",
    destinations: "Куди переходять",
    recentTransitions: "Останні переходи",
    anonymousVisitor: "Відвідувач",
    destChannel: "Telegram-канал",
    destCatalog: "Каталог",
    destContact: "Особистий Telegram",
    destProduct: "Огляд товару в Telegram",
    destOrder: "Замовлення товару",
    destCartOrder: "Замовлення вибраних товарів",
    destOther: "Інший перехід",
    directTraffic: "Прямі переходи",
    noAnalytics: "Даних за цей період ще немає.",
    day: "День",
    week: "Тиждень",
    month: "Місяць",
    chartClose: "Закрити графік",
    chartByHour: "Динаміка за годинами",
    chartByDay: "Динаміка за днями",
    chartTotal: "Значення за період",
    chartEmpty: "За цей період подій ще немає.",
    openChart: "Відкрити графік і пояснення",
    analyticsClickHint: "Натисни на показник, щоб побачити графік і пояснення.",
    recentTransitionsDesc:
      "Останні анонімні переходи: звідки прийшла людина, куди натиснула і який товар дивилася.",
    metricViewsDesc:
      "Скільки разів відкривали сторінки сайту. Одна людина може створити кілька переглядів.",
    metricVisitorsDesc:
      "Орієнтовна кількість різних браузерів або пристроїв. Відвідувач визначається анонімним ID, а не ім’ям.",
    metricProductViewsDesc:
      "Скільки разів відкривали окремі сторінки товарів. Показує реальний інтерес до асортименту.",
    metricChannelClicksDesc:
      "Натискання кнопок, що ведуть у Telegram-канал. Це переходи, а не гарантовані підписки.",
    metricContactClicksDesc:
      "Натискання кнопок для особистого повідомлення в Telegram. Це найсильніший сигнал наміру зв’язатися.",
    metricProductTelegramClicksDesc:
      "Переходи з карток товарів до живих фото, відео й оглядів у Telegram-каналі.",
    metricCatalogClicksDesc:
      "Переходи зі стартової сторінки /start до каталогу товарів.",
    metricFunnelConversionDesc:
      "Частка сесій, які відкрили /start і потім натиснули перехід у Telegram-канал. Це головний показник ефективності посилання з TikTok.",
    metricCartAddsDesc:
      "Скільки разів товари додавали до «Мого вибору». Показує намір порівняти або замовити.",
    metricCompareAddsDesc:
      "Скільки разів товари додавали до порівняння характеристик.",
    metricBundleAddsDesc:
      "Скільки разів обирали додаткові послуги або комплекти до товару.",
    metricDestinationsDesc:
      "Куди люди переходять із сайту: канал, особисті повідомлення, огляд або замовлення.",
    metricTopProductsDesc:
      "Товари з найбільшою кількістю відкриттів за вибраний період.",
    metricSourcesDesc:
      "Звідки прийшли відвідувачі. UTM-мітка має пріоритет, інакше використовується сайт-джерело або прямий перехід.",
    metricDevicesDesc:
      "Розподіл переглядів за типами пристроїв: телефони, планшети та комп’ютери.",
    desktop: "Комп’ютер",
    tablet: "Планшет",
    mobile: "Телефон",
  });
  Object.assign(dict.pl, {
    analytics: "Statystyki",
    productsTab: "Produkty",
    analyticsTitle: "Statystyki strony",
    analyticsSub:
      "Odwiedziny i działania klientów bez zbierania danych osobowych.",
    views: "Wyświetlenia",
    visitors: "Unikalni użytkownicy",
    productViews: "Wyświetlenia produktów",
    telegramClicks: "Przejścia do Telegrama",
    channelClicks: "Kliknięcia do kanału Telegram",
    contactClicks: "Kliknięcia do wiadomości prywatnej",
    productTelegramClicks: "Przejścia do prezentacji produktów",
    funnelConversion: "Konwersja /start → kanał",
    cartAdds: "Dodania do wyboru",
    topProducts: "Najpopularniejsze produkty",
    trafficSources: "Źródła wejść",
    devices: "Urządzenia",
    destinations: "Dokąd przechodzą",
    recentTransitions: "Ostatnie przejścia",
    anonymousVisitor: "Użytkownik",
    destChannel: "Kanał Telegram",
    destCatalog: "Katalog",
    destContact: "Prywatny Telegram",
    destProduct: "Prezentacja produktu w Telegramie",
    destOrder: "Zamówienie produktu",
    destCartOrder: "Zamówienie wybranych produktów",
    destOther: "Inne przejście",
    directTraffic: "Wejścia bezpośrednie",
    noAnalytics: "Brak danych za ten okres.",
    day: "Dzień",
    week: "Tydzień",
    month: "Miesiąc",
    chartClose: "Zamknij wykres",
    chartByHour: "Dynamika godzinowa",
    chartByDay: "Dynamika dzienna",
    chartTotal: "Wartość za okres",
    chartEmpty: "Brak zdarzeń w tym okresie.",
    openChart: "Otwórz wykres i objaśnienie",
    analyticsClickHint: "Kliknij wskaźnik, aby zobaczyć wykres i objaśnienie.",
    recentTransitionsDesc:
      "Ostatnie anonimowe przejścia: skąd przyszła osoba, gdzie kliknęła i jaki produkt oglądała.",
    metricViewsDesc:
      "Liczba otwarć stron serwisu. Jedna osoba może wygenerować kilka wyświetleń.",
    metricVisitorsDesc:
      "Szacunkowa liczba różnych przeglądarek lub urządzeń. Użytkownik jest rozpoznawany po anonimowym ID, nie po nazwisku.",
    metricProductViewsDesc:
      "Liczba otwarć stron poszczególnych produktów. Pokazuje rzeczywiste zainteresowanie ofertą.",
    metricChannelClicksDesc:
      "Kliknięcia prowadzące do kanału Telegram. Są to przejścia, a nie potwierdzone subskrypcje.",
    metricContactClicksDesc:
      "Kliknięcia rozpoczynające prywatną rozmowę w Telegramie. To mocny sygnał zamiaru kontaktu.",
    metricProductTelegramClicksDesc:
      "Przejścia z produktów do realnych zdjęć, filmów i prezentacji na kanale Telegram.",
    metricCatalogClicksDesc:
      "Przejścia ze strony startowej /start do katalogu produktów.",
    metricFunnelConversionDesc:
      "Odsetek sesji, które otworzyły /start, a następnie kliknęły kanał Telegram. To główny wskaźnik skuteczności linku z TikToka.",
    metricCartAddsDesc:
      "Liczba dodań produktów do „Mojego wyboru”. Pokazuje zamiar porównania lub zamówienia.",
    metricCompareAddsDesc: "Liczba dodań produktów do porównania parametrów.",
    metricBundleAddsDesc:
      "Liczba wyborów dodatkowych usług lub zestawów do produktu.",
    metricDestinationsDesc:
      "Dokąd przechodzą użytkownicy: kanał, wiadomość prywatna, prezentacja lub zamówienie.",
    metricTopProductsDesc:
      "Produkty z największą liczbą otwarć w wybranym okresie.",
    metricSourcesDesc:
      "Skąd przyszli użytkownicy. Najpierw uwzględniana jest etykieta UTM, następnie domena odsyłająca albo wejście bezpośrednie.",
    metricDevicesDesc:
      "Podział wyświetleń według urządzeń: telefony, tablety i komputery.",
    desktop: "Komputer",
    tablet: "Tablet",
    mobile: "Telefon",
  });
  Object.assign(dict.uk, {
    startEyebrow: "HUGO MEDIA · ТЕХНІКА З ГАРАНТІЄЮ",
    startTitle: "Усе важливе — в одному місці.",
    startSub:
      "У Telegram першими з’являються нові надходження, живі фото, відео та акції. Для всіх підписників каналу — безкоштовна доставка та спеціальні пропозиції.",
    joinChannel: "Підписатися на Telegram",
    joinChannelHint: "Безкоштовна доставка + спеціальні пропозиції",
    openCatalog: "Переглянути асортимент",
    openCatalogHint: "Ціни, фільтри та характеристики",
    needSelection: "Допомогти підібрати техніку",
    needSelectionHint: "Написати особисто",
    startTrust: "Підписникам каналу — доставка 0 zł · гарантія до 12 місяців",
    channelStrip: "Підпишись: безкоштовна доставка та спеціальні пропозиції",
    subscribe: "Підписатися",
    catalogClicks: "Переходи в каталог",
    channel: "Канал",
  });
  Object.assign(dict.pl, {
    startEyebrow: "HUGO MEDIA · SPRZĘT Z GWARANCJĄ",
    startTitle: "Wszystko, czego potrzebujesz — w jednym miejscu.",
    startSub:
      "W Telegramie najpierw pojawiają się nowości, realne zdjęcia, filmy i promocje. Dla wszystkich obserwujących kanał — darmowa dostawa i specjalne oferty.",
    joinChannel: "Dołącz do Telegrama",
    joinChannelHint: "Darmowa dostawa + specjalne oferty",
    openCatalog: "Zobacz aktualną ofertę",
    openCatalogHint: "Ceny, filtry i specyfikacje",
    needSelection: "Pomoc w wyborze sprzętu",
    needSelectionHint: "Napisz bezpośrednio",
    startTrust:
      "Dla obserwujących kanał — dostawa 0 zł · gwarancja do 12 miesięcy",
    channelStrip: "Dołącz: darmowa dostawa i specjalne oferty",
    subscribe: "Dołącz",
    catalogClicks: "Przejścia do katalogu",
    channel: "Kanał",
  });
  Object.assign(dict.uk, {
    reviewsTab: "Відгуки",
    reviewsTitle: "Відгуки покупців",
    reviewsSub: "Реальні відгуки підсилюють довіру до магазину.",
    addReview: "Додати відгук",
    customerName: "Ім’я покупця",
    reviewUk: "Відгук українською",
    reviewPl: "Відгук польською",
    rating: "Оцінка",
    published: "Опубліковано",
    reviewPhoto: "Скриншот або фото",
    deleteReview: "Видалити відгук?",
    customerReviews: "Що кажуть покупці",
    compare: "Порівняти",
    comparison: "Порівняння",
    compareNow: "Порівняти товари",
    compareLimit: "Можна порівняти до 3 товарів.",
    clearCompare: "Очистити",
    purpose: "Для яких задач",
    advantages: "Основні переваги",
    bundles: "Додатково до товару",
    quantity: "Кількість у наявності",
    onlyOne: "Залишився 1 екземпляр",
    unitsLeft: "шт. у наявності",
    outOfStock: "Немає в наявності",
    purposeStudy: "Для навчання",
    purposeOffice: "Для офісу",
    purposeProgramming: "Для програмування",
    purposeEditing: "Для монтажу",
    purposeGaming: "Для ігор",
    purposeTravel: "Для роботи в дорозі",
    benefitTested: "Перевірено (внутрішня позначка)",
    benefitMetal: "Металевий корпус",
    benefitBattery: "Хороша автономність (внутрішня позначка)",
    benefitKeyboard: "Підсвітка клавіатури",
    benefitTouch: "Сенсорний екран",
    benefitLight: "Легкий корпус",
    benefitGradeA: "Стан класу A",
    bundleMouse: "Мишка +45 zł",
    bundleOffice: "Встановлення Microsoft Office +200 zł",
    bundlePhotoshop: "Встановлення Adobe Photoshop +200 zł",
    bundleSoftware: "Інші програми — за запитом",
    bundleSetup: "Налаштування Windows +50 zł",
    bundleUpgrade: "Апгрейд RAM/SSD — узгодити",
    shareFor: "Посилання для соцмереж",
    shareFacebook: "Facebook",
    shareTiktok: "TikTok",
    shareInstagram: "Instagram",
    shareTelegram: "Telegram",
    linkCopied: "Посилання з міткою скопійовано.",
    conversion: "Конверсія в Telegram",
    compareAdds: "Додавання до порівняння",
    bundleAdds: "Вибір комплектів",
    similar: "Схожі товари",
    conditionShort: "Стан",
    warrantyShort: "Гарантія",
    orderSteps: "Як замовити",
    orderStepsSub: "Підтверджуємо наявність та деталі особисто перед відправленням.",
    orderStepOne: "Обери техніку",
    orderStepOneSub: "Порівняй характеристики й відкрий живі фото у Telegram.",
    orderStepTwo: "Напиши нам",
    orderStepTwoSub: "Кнопка замовлення підставить назву та ціну товару в повідомлення.",
    orderStepThree: "Узгодь доставку й оплату",
    orderStepThreeSub: "Уточнимо спосіб оплати, доставку та умови гарантії до підтвердження замовлення.",
    deliveryNote: "Підписникам Telegram-каналу — безкоштовна доставка та спеціальні пропозиції.",
    trustQuestion: "Питання про повернення або гарантію?",
    trustQuestionSub: "Напиши нам до замовлення — розкажемо умови для конкретного товару.",
    moreRam: "Більше RAM",
    strongerOption: "Потужніший варіант",
    lowerPrice: "Дешевше",
    underBudget: "До 1500 zł",
    productInterest: "Інтерес до товарів",
    productInterestDesc: "Перегляди, натискання «Замовити» та переходи до огляду в Telegram по кожній моделі. CTR — частка сеансів із переглядом, у яких натиснули «Замовити». Це не підтверджені продажі.",
    interestNoContact: "Без звернення",
    interestNoContactDesc: "Сеанси з переглядом моделі без натискання «Замовити» (не означає втрачений продаж).",
    sourceBreakdown: "Джерела переглядів",
    sourceOther: "Інші / прямі",
    productInterestDetail: "Перегляди товару та переходи до особистого повідомлення по днях/годинах. Кліки не означають підтверджені замовлення.",
    trustDetails: "Перед купівлею",
    trustWarranty: "Гарантія",
    trustWarrantyText: "Апаратна гарантія — від 3 до 12 місяців для товарів із гарантією. Точний строк зазначений у картці конкретного товару; відлік починається з дня отримання покупцем.\nГарантія покриває апаратні несправності, не спричинені покупцем. Зарядний пристрій, якщо він входить до комплекту, також покривається гарантією. Комплектність зазначена в описі: зарядний пристрій, лише кабель або без зарядного пристрою.\nНе покриваються несправності, спричинені падінням, залиттям, механічним пошкодженням або неналежним використанням, а також природне зношення акумулятора. Використання власної зарядки саме собою не скасовує гарантію. Відмова можлива, якщо діагностика встановить, що несправність спричинила несумісна або несправна зарядка.\nДля звернення напишіть у Telegram @HGM_Manager або зателефонуйте за вказаним контактним номером. Повідомте модель, дату отримання та опишіть несправність. Передати пристрій можна особисто у Варшаві або поштою за погодженою адресою.\nДіагностика та виконання гарантійного зобов’язання — протягом 14 календарних днів після отримання нами пристрою. Результат діагностики та причину можливої відмови повідомляємо покупцю. Доставка в межах гарантійного обслуговування — за рахунок гаранта. Для пошкодження з вини покупця витрати на пересилання погоджуємо окремо до їх виникнення.\nЦя добровільна гарантія не обмежує законних прав покупця щодо невідповідності товару договору та засобів захисту за рахунок продавця.",
    trustPayment: "Оплата",
    trustPaymentText: "Доступний спосіб оплати узгодимо в особистому повідомленні до підтвердження замовлення.",
    trustDelivery: "Доставка",
    trustDeliveryText: "Надсилаємо InPost або DPD. Умови та адресу погодимо перед відправленням.",
    trustInspection: "Перевірка",
    trustInspectionText: "Перевіряємо техніку перед відправленням. До замовлення можна уточнити результати перевірки в менеджера.",
    trustReturns: "Повернення й обмін",
    trustReturnsText: "Гарантійний випадок: пропонуємо заміну, іншу модель за погодженням із покупцем або повернення сплаченої суми. Якщо ціна альтернативної моделі відрізняється, доплату або повернення різниці погоджуємо окремо. Діагностика й виконання зобов’язання разом займають до 14 календарних днів від отримання нами пристрою.\nЗаконні права споживача діють незалежно від добровільної гарантії. При розірванні договору через невідповідність товару договору за передбачених законом підстав продавець повертає ціну без зволікання, не пізніше 14 днів від отримання товару або підтвердження його відправлення.\nДля дистанційного договору між підприємцем і споживачем, за відсутності законного винятку, покупець може заявити про відмову без пояснення причин протягом 14 днів від отримання товару. Товар потрібно відправити назад протягом 14 днів від заяви. Оплату, включно з вартістю найдешевшої стандартної доставки, повертають протягом 14 днів від отримання заяви, тим самим способом, якщо інше не погоджено без додаткових витрат. Якщо продавець не запропонував забрати товар самостійно, він може затримати повернення до отримання товару або доказу відправлення — залежно від того, що станеться раніше.\nЩоб погодити передачу пристрою та отримати адресу, зверніться в Telegram @HGM_Manager. Цей опис не обмежує обов’язкових прав покупця.",
    purchasedModel: "Придбана модель",
    trackingLinks: "Посилання з мітками для соцмереж",
    trackingLinksHint: "Розмісти відповідне посилання в TikTok, Facebook і Telegram. Без мітки деякі вбудовані браузери не передають джерело переходу.",
    interestViews: "Перегляди",
    interestOrders: "Замовити",
    interestChannel: "Огляд у TG",
    interestRate: "CTR",
    noPhoto: "Фото додається",
  });
  Object.assign(dict.pl, {
    reviewsTab: "Opinie",
    reviewsTitle: "Opinie klientów",
    reviewsSub: "Prawdziwe opinie zwiększają zaufanie do sklepu.",
    addReview: "Dodaj opinię",
    customerName: "Imię klienta",
    reviewUk: "Opinia po ukraińsku",
    reviewPl: "Opinia po polsku",
    rating: "Ocena",
    published: "Opublikowana",
    reviewPhoto: "Zrzut ekranu lub zdjęcie",
    deleteReview: "Usunąć opinię?",
    customerReviews: "Co mówią klienci",
    compare: "Porównaj",
    comparison: "Porównanie",
    compareNow: "Porównaj produkty",
    compareLimit: "Możesz porównać maksymalnie 3 produkty.",
    clearCompare: "Wyczyść",
    purpose: "Do jakich zadań",
    advantages: "Najważniejsze zalety",
    bundles: "Dodatki do produktu",
    quantity: "Liczba dostępnych sztuk",
    onlyOne: "Została 1 sztuka",
    unitsLeft: "szt. dostępne",
    outOfStock: "Brak w magazynie",
    purposeStudy: "Do nauki",
    purposeOffice: "Do biura",
    purposeProgramming: "Do programowania",
    purposeEditing: "Do montażu",
    purposeGaming: "Do gier",
    purposeTravel: "Do pracy w podróży",
    benefitTested: "Sprawdzono (oznaczenie wewnętrzne)",
    benefitMetal: "Metalowa obudowa",
    benefitBattery: "Dobra bateria (oznaczenie wewnętrzne)",
    benefitKeyboard: "Podświetlana klawiatura",
    benefitTouch: "Ekran dotykowy",
    benefitLight: "Lekka obudowa",
    benefitGradeA: "Stan klasy A",
    bundleMouse: "Mysz +45 zł",
    bundleOffice: "Instalacja Microsoft Office +200 zł",
    bundlePhotoshop: "Instalacja Adobe Photoshop +200 zł",
    bundleSoftware: "Inne programy — na zapytanie",
    bundleSetup: "Konfiguracja Windows +50 zł",
    bundleUpgrade: "Rozbudowa RAM/SSD — ustalić",
    shareFor: "Linki do social media",
    shareFacebook: "Facebook",
    shareTiktok: "TikTok",
    shareInstagram: "Instagram",
    shareTelegram: "Telegram",
    linkCopied: "Link z oznaczeniem został skopiowany.",
    conversion: "Konwersja do Telegrama",
    compareAdds: "Dodania do porównania",
    bundleAdds: "Wybrane dodatki",
    similar: "Podobne produkty",
    conditionShort: "Stan",
    warrantyShort: "Gwarancja",
    orderSteps: "Jak zamówić",
    orderStepsSub: "Przed wysyłką osobiście potwierdzamy dostępność i szczegóły.",
    orderStepOne: "Wybierz sprzęt",
    orderStepOneSub: "Porównaj parametry i zobacz zdjęcia w Telegramie.",
    orderStepTwo: "Napisz do nas",
    orderStepTwoSub: "Przycisk zamówienia doda model i cenę do wiadomości.",
    orderStepThree: "Ustal dostawę i płatność",
    orderStepThreeSub: "Przed potwierdzeniem ustalimy sposób płatności, dostawę i warunki gwarancji.",
    deliveryNote: "Obserwujący kanał Telegram otrzymują darmową dostawę i specjalne oferty.",
    trustQuestion: "Pytania o zwrot lub gwarancję?",
    trustQuestionSub: "Napisz przed zakupem — przedstawimy warunki dla konkretnego produktu.",
    moreRam: "Więcej RAM",
    strongerOption: "Mocniejszy wariant",
    lowerPrice: "Taniej",
    underBudget: "Do 1500 zł",
    productInterest: "Zainteresowanie produktami",
    productInterestDesc: "Wyświetlenia, kliknięcia „Zamów” i przejścia do prezentacji w Telegramie według modelu. CTR to udział sesji z wyświetleniem, w których kliknięto „Zamów”. Nie są to potwierdzone transakcje.",
    interestNoContact: "Bez kontaktu",
    interestNoContactDesc: "Sesje z widokiem modelu bez kliknięcia „Zamów” (nie oznacza utraconej sprzedaży).",
    sourceBreakdown: "Źródła wyświetleń",
    sourceOther: "Inne / bezpośrednie",
    productInterestDetail: "Wyświetlenia produktu i przejścia do prywatnej wiadomości według dni/godzin. Kliknięcia nie oznaczają potwierdzonych zamówień.",
    trustDetails: "Przed zakupem",
    trustWarranty: "Gwarancja",
    trustWarrantyText: "Gwarancja na sprzęt wynosi od 3 do 12 miesięcy dla produktów objętych gwarancją. Dokładny okres jest podany w karcie produktu i liczony od dnia otrzymania go przez kupującego.\nGwarancja obejmuje usterki sprzętowe niezawinione przez kupującego. Ładowarka dołączona do zestawu również jest objęta gwarancją. Wyposażenie wskazujemy w opisie: ładowarka, sam kabel lub brak ładowarki.\nGwarancja nie obejmuje usterek spowodowanych upadkiem, zalaniem, uszkodzeniem mechanicznym lub niewłaściwym użytkowaniem ani naturalnego zużycia akumulatora. Samo używanie własnej ładowarki nie powoduje utraty gwarancji. Odmowa jest możliwa, jeśli diagnostyka wykaże, że usterkę spowodowała niekompatybilna lub niesprawna ładowarka.\nZgłoszenia przyjmujemy przez Telegram @HGM_Manager lub pod podanym numerem kontaktowym. Podaj model, datę otrzymania i opis usterki. Sprzęt można przekazać osobiście w Warszawie lub wysłać na uzgodniony adres.\nDiagnostykę i wykonanie zobowiązania gwarancyjnego realizujemy w ciągu 14 dni kalendarzowych od otrzymania sprzętu. Informujemy kupującego o wyniku diagnostyki i przyczynie ewentualnej odmowy. Dostawa w ramach obsługi gwarancyjnej odbywa się na koszt gwaranta. Przy uszkodzeniu z winy kupującego koszty przesyłek uzgadniamy osobno, zanim zostaną poniesione.\nGwarancja nie ogranicza ustawowych środków ochrony prawnej przysługujących kupującemu ze strony i na koszt sprzedawcy w przypadku niezgodności towaru z umową.",
    trustPayment: "Płatność",
    trustPaymentText: "Dostępną metodę płatności ustalimy w prywatnej wiadomości przed potwierdzeniem zamówienia.",
    trustDelivery: "Dostawa",
    trustDeliveryText: "Wysyłamy przez InPost lub DPD. Warunki i adres ustalimy przed wysyłką.",
    trustInspection: "Sprawdzenie",
    trustInspectionText: "Sprawdzamy sprzęt przed wysyłką. Przed zamówieniem możesz zapytać sprzedawcę o wyniki kontroli.",
    trustReturns: "Zwroty i wymiany",
    trustReturnsText: "W przypadku objętym gwarancją proponujemy wymianę, inny model uzgodniony z kupującym lub zwrot zapłaconej kwoty. Jeżeli cena alternatywnego modelu jest inna, dopłatę lub zwrot różnicy uzgadniamy osobno. Diagnostyka i wykonanie zobowiązania łącznie trwają do 14 dni kalendarzowych od otrzymania sprzętu.\nUstawowe prawa konsumenta są niezależne od dobrowolnej gwarancji. Przy odstąpieniu od umowy z powodu niezgodności towaru z umową, gdy zachodzą ustawowe przesłanki, sprzedawca zwraca cenę niezwłocznie, nie później niż w ciągu 14 dni od otrzymania towaru lub dowodu jego odesłania.\nPrzy umowie zawartej na odległość między przedsiębiorcą a konsumentem, jeśli nie zachodzi ustawowy wyjątek, kupujący może odstąpić bez podania przyczyny w ciągu 14 dni od otrzymania towaru. Towar należy odesłać w ciągu 14 dni od odstąpienia. Zwrot płatności, w tym kosztu najtańszej standardowej dostawy, następuje w ciągu 14 dni od otrzymania oświadczenia, tą samą metodą, chyba że uzgodniono inną bez dodatkowych kosztów. Jeżeli sprzedawca nie zaproponował odbioru towaru, może wstrzymać zwrot do otrzymania towaru lub dowodu odesłania — zależnie od tego, co nastąpi wcześniej.\nAby uzgodnić przekazanie sprzętu i otrzymać adres, skontaktuj się przez Telegram @HGM_Manager. Ten opis nie ogranicza obowiązkowych praw kupującego.",
    purchasedModel: "Kupiony model",
    trackingLinks: "Linki z oznaczeniem źródła",
    trackingLinksHint: "Umieść odpowiedni link na TikToku, Facebooku i Telegramie. Bez oznaczenia niektóre przeglądarki aplikacji nie przekazują źródła ruchu.",
    interestViews: "Wyświetlenia",
    interestOrders: "Zamów",
    interestChannel: "Pokaz w TG",
    interestRate: "CTR",
    noPhoto: "Zdjęcie wkrótce",
  });
  Object.assign(dict.uk, {
    privacySettings: "Налаштування аналітики",
    privacyTitle: "Аналітика сайту",
    privacyDescription: "З вашого дозволу ми зберігаємо випадковий ідентифікатор у браузері та передаємо до Supabase перегляди товарів, кліки, пошукові запити без результатів, джерело переходу й тип пристрою. Це допомагає покращувати каталог. Без згоди сайт і вибрані товари працюють як завжди. Згоду можна змінити будь-коли внизу сторінки.",
    privacyAccept: "Дозволити аналітику",
    privacyDecline: "Без аналітики",
  });
  Object.assign(dict.pl, {
    privacySettings: "Ustawienia analityki",
    privacyTitle: "Analityka strony",
    privacyDescription: "Za Twoją zgodą zapisujemy losowy identyfikator w przeglądarce i przesyłamy do Supabase odsłony produktów, kliknięcia, zapytania bez wyników, źródło wizyty i typ urządzenia. Pomaga nam to ulepszać katalog. Bez zgody strona i lista wybranych produktów działają normalnie. Zgodę można zmienić w dowolnym momencie w stopce.",
    privacyAccept: "Zezwól na analitykę",
    privacyDecline: "Bez analityki",
  });
  Object.assign(dict.uk, {
    charger: "Комплектація зарядки",
    chargerUnknown: "Не вказано",
    chargerAdapter: "Зарядний пристрій із блоком живлення",
    chargerCable: "Лише кабель, без блока живлення",
    chargerNone: "Без зарядного пристрою та кабелю",
  });
  Object.assign(dict.pl, {
    charger: "Zestaw do ładowania",
    chargerUnknown: "Nie podano",
    chargerAdapter: "Ładowarka z zasilaczem",
    chargerCable: "Tylko kabel, bez zasilacza",
    chargerNone: "Bez ładowarki i kabla",
  });
  function readLocal(k, f) {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? f;
    } catch {
      return f;
    }
  }
  function writeLocal(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
  function pictureUrl(p, small=false) {
    return typeof p === "string" ? db.photoUrl(p, small) : p.url;
  }
  function notify(message) {
    q("#hp-notice").textContent = message;
  }
  function clearPictures() {
    formImages.forEach((p) => {
      if (typeof p !== "string") URL.revokeObjectURL(p.url);
    });
    formImages = [];
  }
  async function refresh() {
    const publicOnly=!admin&&adminRoute===null&&!db.authCallback;
    const [picks, nextProducts, nextReviews] = await Promise.all([
      publicOnly?db.publicStore().then(s=>s.picks).catch(()=>db.listDailyPicks()).catch(()=>({date:'',ids:[],endsAt:null})):db.listDailyPicks(),
      publicOnly?db.listPublicProducts().catch(()=>db.listProducts()):db.listProducts(),
      publicOnly?db.publicStore().then(s=>s.reviews).catch(()=>db.listReviews()).catch(()=>[]):db.listReviews(),
    ]);
    dailyPicksDate = picks.date;
    dailyPicks = picks.ids;
    dailyPicksExpiry = picks.endsAt;
    cleanupPicksExpiry();
    cleanupPicksExpiry = watchPicksExpiry(dailyPicksExpiry, () => {
      if (!loading && (view === "home" || (view === "picks" && admin))) render();
    });
    products = nextProducts;
    reviews = nextReviews;
    const previousCartSize = cart.length;
    cart = reconcileCart(cart, products);
    if (cart.length < previousCartSize) saveCartOptions();
    writeLocal("hmg-cart", cart);
    compare = comparisonSelection(products,compare).map(p=>p.id);
    writeLocal("hmg-compare", compare);
  }
  async function run(fn) {
    if (busy) return;
    busy = true;
    root.setAttribute("aria-busy", "true");
    try {
      await fn();
    } catch (error) {
      const message = /editConflict/.test(error.message || "") ? extra.message(error) : t(
        error.message === "notAdmin" ? "notAdmin"
          : error.message === "validation" ? "validation"
            : error.message === "imageError" ? "imageError"
              : error.message === "selectionUnavailable" ? "dailyPicksUnavailable"
                : error.message === "saveUnconfirmed" ? "dailyPicksSaveError"
                  : error.message === "picksExpiryInvalid" ? "dailyPicksExpiryInvalid" : "error",
      );
      const formError = q("#hp-form-error") || q("#hp-picks-error");
      if (formError) {
        q("#hp-form .hp-inline-error")?.remove();
        const field = error.field ? q(`#hp-form [name="${error.field}"]`) : null;
        const label = field?.closest(".hp-field")?.firstChild?.textContent?.trim() || error.field || "";
        const detail = error.field === 'marketSource'
          ? (lang==='pl'?'Podaj cenę, datę i publiczny adres HTTPS sprawdzonej oferty.':'Для звіреної пропозиції вкажи ціну, дату й публічне HTTPS-посилання.')
          : error.field === "telegramPost"
          ? (lang === "pl" ? "Wklej link do wpisu w kanale t.me/h_m_g_pl." : "Встав посилання на допис із каналу t.me/h_m_g_pl.")
          : error.field?.endsWith("Enabled")
            ? (lang === "pl" ? "Sprawdź zgodność rozbudowy z obecną pamięcią RAM lub dyskiem SSD." : "Перевір, чи апгрейд більший за поточну RAM або SSD.")
            : error.field ? `${message} ${label}` : message;
        formError.textContent = detail;
        if (field) {
          const group=field.closest('details');if(group)group.open=true;
          const inline = document.createElement("span");
          inline.className = "hp-inline-error hp-alert";
          inline.textContent = detail;
          field.closest(".hp-field")?.append(inline);
        }
        (field?.closest(".hp-field") || formError).scrollIntoView({ behavior: "smooth", block: "center" });
        field?.focus({ preventScroll: true });
      } else notify(message);
    } finally {
      busy = false;
      root.removeAttribute("aria-busy");
    }
  }
  function analyticsId(storage, key) {
    try {
      let value = storage.getItem(key);
      if (!value) {
        value = crypto.randomUUID();
        storage.setItem(key, value);
      }
      return value;
    } catch {
      return crypto.randomUUID();
    }
  }
  const consentKey = "hmg-analytics-consent";
  let analyticsConsent = null;
  try {
    const choice = localStorage.getItem(consentKey);
    if (choice === "yes" || choice === "no") analyticsConsent = choice === "yes";
  } catch {}
  if (analyticsConsent !== true) {
    try {
      localStorage.removeItem("hmg-visitor-id");
      sessionStorage.removeItem("hmg-session-id");
    } catch {}
  }
  let consentOpen = analyticsConsent === null;
  function setAnalyticsConsent(allowed) {
    const wasAllowed = analyticsConsent === true;
    analyticsConsent = allowed;
    consentOpen = false;
    try {
      localStorage.setItem(consentKey, allowed ? "yes" : "no");
      if (!allowed) {
        localStorage.removeItem("hmg-visitor-id");
        sessionStorage.removeItem("hmg-session-id");
      }
    } catch {}
    renderConsent();
    if (allowed && !wasAllowed) {
      recordEvent("page_view");
      if (view === "detail") recordEvent("product_view", selected);
    }
  }
  function renderConsent() {
    let panel = q("#hp-privacy-panel");
    if (!panel) {
      panel = document.createElement("aside");
      panel.id = "hp-privacy-panel";
      panel.className = "hp-privacy-panel";
      q("#hp-content").before(panel);
    }
    let settings = q("#hp-privacy-settings");
    if (!settings) {
      settings = document.createElement("button");
      settings.type = "button";
      settings.id = "hp-privacy-settings";
      q(".hp-bottom").append(settings);
    }
    settings.textContent = t("privacySettings");
    panel.hidden = !consentOpen || admin;
    panel.innerHTML = panel.hidden ? "" : `<div><details class="hp-privacy-details"><summary aria-label="${t('privacyTitle')} — ${lang==='uk'?'Які дані збираємо':'Jakie dane zbieramy'}"><strong>${t("privacyTitle")}</strong> <span>${lang==='uk'?'Які дані збираємо':'Jakie dane zbieramy'}</span></summary><p>${t("privacyDescription")} ${lang==="uk"?"Для аналізу продажів зберігаємо кампанію, номер переходу в Telegram, вибрані товари, опції й суми.":"Do analizy sprzedaży zapisujemy kampanię, identyfikator przejścia do Telegrama, wybrane produkty, opcje i kwoty."}</p></details></div><div class="hp-privacy-actions"><button type="button" class="hp-button" id="hp-privacy-decline" aria-label="${t('privacyDecline')}"><span>${t("privacyDecline")}</span><span class="hm-short-choice">${lang==='uk'?'Відхилити':'Odrzuć'}</span></button><button type="button" class="hp-button hp-primary" id="hp-privacy-accept" aria-label="${t('privacyAccept')}"><span>${t("privacyAccept")}</span><span class="hm-short-choice">${lang==='uk'?'Дозволити':'Zezwól'}</span></button></div>`;
  }
  let entryReferrer = "",
    trafficSource =
      new URLSearchParams(location.search).get("utm_source")?.slice(0, 80) ||
      "";
  try {
    const ref = document.referrer ? new URL(document.referrer) : null;
    if (ref && ref.origin !== location.origin) {
      entryReferrer = ref.hostname.slice(0, 255);
      if (!trafficSource) trafficSource = entryReferrer;
    }
  } catch {}
  if (!trafficSource) trafficSource = "direct";
  function deviceType() {
    const width = Math.min(screen.width, window.innerWidth);
    return width < 700 ? "mobile" : width < 1024 ? "tablet" : "desktop";
  }
  let searchAnalyticsTimer, lastSearchAnalytics="";
  function scheduleSearchAnalytics(){
    clearTimeout(searchAnalyticsTimer);
    searchAnalyticsTimer=setTimeout(()=>{
      const term=safeSearch(search);
      if(view!=="catalog"||admin||analyticsConsent!==true||!db.ready||!term||visible().length)return;
      const key=JSON.stringify([term,cat,filters]);if(key===lastSearchAnalytics)return;
      lastSearchAnalytics=key;recordEvent("search_no_results",null,term,cat>=0||Object.values(filters).some(Boolean)?"filtered":"all");
    },1200);
  }
  const campaign=(new URLSearchParams(location.search).get('utm_campaign')||'').trim();
  function recordEvent(event_type, product_id = null, destination = "", placement = "", order_items=null) {
    if (navigator.webdriver || /bot\b|crawler|spider|headlesschrome|facebookexternalhit|lighthouse/i.test(navigator.userAgent) || document.prerendering) return Promise.resolve();
    if (admin || !db.ready || analyticsConsent !== true) return Promise.resolve();
    return db.trackEvent({
      visitor_id: analyticsId(localStorage, "hmg-visitor-id"),
      session_id: analyticsId(sessionStorage, "hmg-session-id"),
      event_type,
      product_id,
      path: location.pathname.slice(0,256),
      ...(/^[\p{L}\p{N}_. -]{1,64}$/u.test(campaign)?{campaign}:{}),
      ...(order_items?.length?{order_items}:{}),
      referrer_host: entryReferrer,
      traffic_source: trafficSource,
      device_type: deviceType(),
      language: lang,
      destination: String(destination || "").slice(0, 80),
      placement: String(placement || "").slice(0,40),
    }).catch(() => {});
  }
  async function startTelegramOrder(items, cartOrder=false, reserve=false) {
    const now=Date.now();
    const {bundles,upgrades}=orderChoices(cartOrder,savedOptions,productOptions,items[0].id);
    const text=(reserve?(lang==='pl'?'Proszę o rezerwację i potwierdzenie terminu.':'Прошу забронювати й підтвердити термін бронювання.')+'\n':'')+orderText(items,lang,location.origin,bundles,upgrades,now);
    let code="";
    if(!admin && db.ready && analyticsConsent===true && !navigator.webdriver && !document.prerendering && !/bot\b|crawler|spider|headlesschrome|facebookexternalhit|lighthouse/i.test(navigator.userAgent)){
      code=makeReference();
    }
    const lines=items.map(p=>{
      const c=configuration(p,bundles[p.id],upgrades[p.id],lang,now);
      return {id:p.id,amount:Math.round(c.total*100),options:[...Object.values(c.upgrades),...c.bundles]};
    });
    const cents=lines.reduce((sum,l)=>sum+l.amount,0);
    const kind=reserve?'telegram_reserve':cartOrder?'telegram_cart_order':'telegram_order';
    await recordBeforeNavigation("telegram_click",cartOrder?null:items[0].id,kind,code?code+":"+cents:"",lines.length<=100?lines:null);
    location.href=telegramLink(code?(lang==="pl"?"Nr zgłoszenia":"Номер звернення")+" #"+code+"\n"+text:text);
  }
  function recordBeforeNavigation(event_type, product_id, destination, placement="", lines=null) {
    return Promise.race([
      recordEvent(event_type, product_id, destination,placement,lines),
      new Promise((resolve) => setTimeout(resolve, 600)),
    ]);
  }
  async function selectAnalyticsDates(range, preset = 0) {
    statsDates = validateAnalyticsDates(range);
    statsRange = preset;
    statsMetric = "";
    reportOpen = false;
    analyticsReport = null;
    history.replaceState(null, "", "?admin=stats&from="+statsDates.from+"&to="+statsDates.to);
    await loadAnalytics();
  }
  async function loadAnalytics() {
    const generation = ++analyticsLoadGeneration, dates = {...statsDates};
    statsLoading = true;
    statsError = false;
    render();
    try {
      const rows = await db.listAnalytics(dates);
      if (generation === analyticsLoadGeneration) analyticsEvents = rows;
    } catch {
      if (generation === analyticsLoadGeneration) statsError = true;
    } finally {
      if (generation === analyticsLoadGeneration) { statsLoading = false; render(); }
    }
  }
  async function loadAudit() {
    if (!owner) return;
    auditLoading = true;
    auditError = false;
    render();
    try {
      auditRows = await db.listAudit();
    } catch {
      auditError = true;
    } finally {
      auditLoading = false;
      render();
    }
  }
  function adminNav(active) {
    return `<div class="hp-admin-tabs"><button type="button" class="hp-button ${active === "admin" ? "hp-primary" : ""}" data-view="admin">${icon("package")}${t("productsTab")}</button><button type="button" class="hp-button ${active === "picks" ? "hp-primary" : ""}" data-view="picks">${icon("sparkles")}${t("dailyPicks")}</button><button type="button" class="hp-button ${active === "reviews" ? "hp-primary" : ""}" data-view="reviews">${icon("star")}${t("reviewsTab")}</button><button type="button" class="hp-button ${active === "stats" ? "hp-primary" : ""}" data-view="stats">${icon("bar-chart-3")}${t("analytics")}</button>${owner ? `<button type="button" class="hp-button ${active === "activity" ? "hp-primary" : ""}" data-view="activity">${icon("history")}${t("activity")}</button>` : ""}</div>`;
  }
  function publishedPicks() {
    return dailyPicksActive({ date: dailyPicksDate, endsAt: dailyPicksExpiry }) ? dailyPicks : [];
  }
  function resetPicksDraft() {
    draftPicks = [...publishedPicks()];
    draftPicksPeriod = draftPicks.length ? "custom" : "today";
    draftPicksUntil = draftPicks.length ? utcToWarsawDateTime(dailyPicksExpiry) : picksExpiryPreset("today");
  }
  function picksDraftUnchanged() {
    const published = publishedPicks();
    return draftPicks.length === published.length && draftPicks.every((id, i) => id === published[i])
      && (!draftPicks.length || warsawDateTimeToUtc(draftPicksUntil) === dailyPicksExpiry);
  }
  function updatePicksSaveButton() {
    const button = q("#hp-save-picks");
    if (button) { button.disabled = picksDraftUnchanged(); button.textContent = t(button.disabled ? "dailyPicksSaved" : "dailyPicksSave"); }
    if (q("#hp-picks-error")) q("#hp-picks-error").textContent = "";
  }
  function renderDailyPicksAdmin() {
    const available = products.filter((p) => p.status === 0 && stockQty(p) > 0);
    const eligibleIds = new Set(available.map((p) => p.id));
    draftPicks = draftPicks.filter((id) => eligibleIds.has(id));
    const published = publishedPicks();
    const unchanged = picksDraftUnchanged();
    const publishedNames = published.map((id) => products.find((p) => p.id === id)?.name || `HMG-${id}`);
    q("#hp-content").innerHTML = `${adminNav("picks")}
      <div class="hp-intro"><div><h1>${t("dailyPicks")}</h1><span class="hp-muted">${t("dailyPicksSub")}</span></div></div>
      <section class="hp-picks-admin">
        <div class="hp-picks-published" role="status"><strong>${t("dailyPicksPublished")}</strong><p>${publishedNames.length ? publishedNames.map((name) => esc(name)).join(" · ") : t("dailyPicksNothingPublished")}</p>${published.length ? `<p>${t("dailyPicksUntil")}: <strong>${esc(utcToWarsawDateTime(dailyPicksExpiry).replace("T", " "))}</strong> · ${t("dailyPicksWarsaw")}</p>` : ""}</div>
        <div class="hp-picks-schedule">
          <label class="hp-field">${t("dailyPicksDuration")}
            <select id="hp-picks-period">${[["today", "dailyPicksToday"], ["24", "dailyPicks24h"], ["72", "dailyPicks3d"], ["168", "dailyPicks7d"], ["custom", "dailyPicksCustom"]].map(([value, label]) => `<option value="${value}" ${draftPicksPeriod === value ? "selected" : ""}>${t(label)}</option>`).join("")}</select>
          </label>
          <label class="hp-field">${t("dailyPicksUntil")}
            <input type="datetime-local" id="hp-picks-until" value="${esc(draftPicksUntil)}" step="60" aria-describedby="hp-picks-time-help">
          </label>
          <p id="hp-picks-time-help">${t("dailyPicksScheduleHelp")}</p>
        </div>
        <p>${t("dailyPicksHelp")}</p><strong>${t("dailyPicksCount")}: ${draftPicks.length}/2</strong>
        <div class="hp-picks-options">${available.map((p) => `<label class="hp-picks-option"><input type="checkbox" data-pick="${p.id}" ${draftPicks.includes(p.id) ? "checked" : ""}><span class="hp-picks-image">${p.images.length ? `<img src="${esc(pictureUrl(p.images[0], true))}" alt="">` : icon(icons[p.cat])}</span><span><b>${esc(p.name)}</b><small>HMG-${String(p.id).padStart(3, "0")} · ${money(effectivePrice(p))} zł</small></span></label>`).join("") || `<p>${t("empty")}</p>`}</div>
        <p id="hp-picks-error" class="hp-inline-error" role="alert"></p>
        <button type="button" class="hp-button hp-primary" id="hp-save-picks" ${unchanged ? "disabled" : ""}>${t(unchanged ? "dailyPicksSaved" : "dailyPicksSave")}</button>
      </section>`;
  }
  function renderAudit() {
    const content = q("#hp-content");
    const labels = { homepage: lang==="uk"?"Головний екран":"Ekran główny", name: t("name"), brand: t("brand"), cat: t("category"), status: t("status"), price: t("price"), condition: t("condition"), warranty: t("warranty"), images: t("activityPhotos"), specs: t("activityOther"), text_uk: t("reviewUk"), text_pl: t("reviewPl"), customer_name: t("customerName"), purchased_model: t("purchasedModel"), rating: t("rating"), is_published: t("published"), product_ids: t("activityPickIds"), for_date: t("activityPickDate"), expires_at: t("dailyPicksUntil") };
    const stringify = (value, key) => {
      if (key === "expires_at") return esc(value ? utcToWarsawDateTime(new Date(value).toISOString()).replace("T", " ") + " · " + t("dailyPicksWarsaw") : "—");
      if (key === "images") return String((value || []).length);
      if (key === "product_ids") return esc((value || []).map((id) => products.find((p) => p.id === Number(id))?.name || `HMG-${id}`).join(", ") || "—");
      const raw = typeof value === "object" ? JSON.stringify(value || {}) : String(value ?? "—");
      return esc(raw.length > 160 ? `${raw.slice(0, 157)}…` : raw);
    };
    content.innerHTML = `${adminNav("activity")}<div class="hp-intro"><div><h1>${t("activity")}</h1><span class="hp-muted">${t("activitySub")}</span></div></div>${auditLoading ? `<p>${t("loading")}</p>` : auditError ? `<p role="alert">${t("activityError")}</p>` : auditRows.length ? `<div class="hp-audit-list">${auditRows.map((row) => {
      const before = row.before_data || {};
      const after = row.after_data || {};
      const name = row.entity === "recommendation" ? (after.for_date || before.for_date) : after.name || before.name || after.customer_name || before.customer_name || `#${row.entity_id}`;
      const changes = Object.keys({ ...before, ...after }).filter((key) => !["created_at", "updated_at", "id"].includes(key) && JSON.stringify(before[key]) !== JSON.stringify(after[key]));
      return `<article class="hp-audit-item"><div class="hp-audit-heading"><strong>${t(row.action === "INSERT" ? "activityNew" : row.action === "DELETE" ? "activityDelete" : "activityUpdate")} · ${t(row.entity === "product" ? "activityProduct" : row.entity === "recommendation" ? "activityRecommendation" : row.entity === "settings" ? "activitySettings" : "activityReview")}: ${esc(name)}</strong><time datetime="${esc(row.created_at)}">${esc(new Intl.DateTimeFormat(lang === "uk" ? "uk-UA" : "pl-PL", { dateStyle: "medium", timeStyle: "short" }).format(new Date(row.created_at)))}</time></div><div class="hp-muted hp-small">${esc(row.actor_email || t("activitySystem"))}${row.entity === "recommendation" ? "" : ` · #${row.entity_id}`}</div>${changes.length ? `<details><summary>${changes.map((key) => esc(labels[key] || key)).join(" · ")}</summary><div class="hp-audit-diff">${changes.map((key) => `<div><b>${esc(labels[key] || key)}</b><span>${t("activityOld")}: ${stringify(before[key], key)}</span><span>${t("activityNow")}: ${stringify(after[key], key)}</span></div>`).join("")}</div></details>` : ""}</article>`;
    }).join("")}</div>` : `<p class="hp-empty">${t("activityEmpty")}</p>`}`;
  }
  function countBy(rows, key, filter = () => true) {
    const counts = new Map();
    rows.filter(filter).forEach((row) => {
      const value = row[key] || "";
      counts.set(value, (counts.get(value) || 0) + 1);
    });
    return [...counts].sort((a, b) => b[1] - a[1]);
  }
  function renderAdminReport(report) {
    const summary = report.current, comparison = report, changes = report.changes, source = summary.topSource ? (summary.topSource[0] === "direct" ? (lang === "uk" ? "Прямі переходи" : "Wejścia bezpośrednie") : summary.topSource[0]) : "", top = summary.topProduct ? products.find((p) => Number(p.id) === summary.topProduct[0])?.name || ("HMG-" + summary.topProduct[0]) : "", weak = summary.weakProduct ? products.find((p) => Number(p.id) === summary.weakProduct.id)?.name || ("HMG-" + summary.weakProduct.id) : "", rate = summary.productSessions ? Math.round(summary.contactSessions / summary.productSessions * 100) : 0, uk = lang === "uk";
    const findings = [], metrics = [["visitors",uk?"Відвідувачі":"Odwiedzający"],["pageViews",uk?"Перегляди":"Wyświetlenia"],["productViews",uk?"Перегляди товарів":"Wyświetlenia produktów"],["contactClicks",uk?"Кліки звернення":"Kliknięcia kontaktu"],["cartAdds",uk?"Додали до кошика":"Dodania do koszyka"]];
    const deltaText = key => changes[key] === null ? (uk ? "нові" : "nowe") : (changes[key] > 0 ? "+" : "") + changes[key] + "%";
    const metricHtml = metrics.map(([key,label]) => "<span>" + label + "<b>" + summary[key] + "</b><small>" + (uk ? "до минулого періоду: " : "wobec poprzedniego okresu: ") + comparison.previous[key] + " · " + deltaText(key) + "</small></span>").join("");
    if (changes.pageViews > 0) findings.push("<li class=\"hp-report-good\"><b>" + (uk ? "Трафік зростає" : "Ruch rośnie") + "</b><span>" + (uk ? "Переглядів більше на " : "Wyświetleń więcej o ") + changes.pageViews + "% " + (uk ? "проти попереднього періоду." : "niż w poprzednim okresie.") + "</span></li>");
    if (changes.pageViews < 0) findings.push("<li class=\"hp-report-attention\"><b>" + (uk ? "Трафік просів" : "Ruch spadł") + "</b><span>" + (uk ? "Переглядів менше на " : "Wyświetleń mniej o ") + Math.abs(changes.pageViews) + "%. " + (uk ? "Перевір останні публікації та посилання на сайт." : "Sprawdź ostatnie publikacje i linki do strony.") + "</span></li>");
    if (summary.visitors && source) findings.push("<li><b>" + (uk ? "Найкраще джерело" : "Najlepsze źródło") + "</b><span>" + esc(source) + " — " + summary.topSource[1] + (uk ? " переходів." : " wejść.") + "</span></li>");
    if (top) findings.push("<li><b>" + (uk ? "Найпопулярніший товар" : "Najpopularniejszy produkt") + "</b><span>" + esc(top) + " — " + summary.topProduct[1] + (uk ? " переглядів." : " wyświetleń.") + "</span></li>");
    if (summary.productSessions >= 10 && rate >= 5) findings.push("<li class=\"hp-report-good\"><b>" + (uk ? "Перегляди приводять до звернень" : "Wyświetlenia prowadzą do kontaktów") + "</b><span>" + rate + "% " + (uk ? "сесій із переглядом товару завершилися кліком звернення." : "sesji z wyświetleniem produktu zakończyło się kliknięciem kontaktu.") + "</span></li>");
    if (summary.productSessions >= 10 && rate < 5) findings.push("<li class=\"hp-report-attention\"><b>" + (uk ? "Мало звернень після перегляду" : "Mało kontaktów po wyświetleniu") + "</b><span>" + rate + "%. " + (uk ? "Перевір, чи помітна кнопка замовлення та чи зрозумілі умови доставки." : "Sprawdź widoczność przycisku zamówienia i jasność dostawy.") + "</span></li>");
    if (weak) findings.push("<li class=\"hp-report-attention\"><b>" + (uk ? "Товар переглядають, але рідко питають" : "Produkt jest oglądany, ale rzadko wybierany") + "</b><span>" + esc(weak) + ": " + summary.weakProduct.sessions + (uk ? " сесій, " : " sesji, ") + summary.weakProduct.contactSessions + (uk ? " звернень. Перевір ціну, фото, стан і наявність." : " kontaktów. Sprawdź cenę, zdjęcia, stan i dostępność.") + "</span></li>");
    if (summary.noResultSearches) findings.push("<li class=\"hp-report-attention\"><b>" + (uk ? "Пошук без результату" : "Wyszukiwanie bez wyników") + "</b><span>" + summary.noResultSearches + (uk ? " пошуків" : " wyszukiwań") + (summary.topSearch ? ": «" + esc(summary.topSearch) + "»" : "") + (uk ? ". Перевір наявність і назву товару." : ". Sprawdź dostępność i nazwę produktu.") + "</span></li>");
    if (summary.productSessions < 10 && summary.visitors) findings.push("<li><b>" + (uk ? "Поки мало даних для оцінки конверсії" : "Za mało danych do oceny konwersji") + "</b><span>" + (uk ? "Дивись звіт за тиждень або місяць." : "Sprawdź raport tygodniowy lub miesięczny.") + "</span></li>");
    if (!summary.visitors) findings.push("<li><b>" + (uk ? "Даних поки немає" : "Brak danych") + "</b><span>" + (uk ? "Аналітика рахує відвідування після згоди на її збір." : "Analityka zapisuje wizyty po wyrażeniu zgody.") + "</span></li>");
    const period = analyticsPeriodLabel(statsDates, lang);
    return "<section class=\"hp-stat-panel hp-admin-report\" role=\"status\"><div class=\"hp-report-heading\"><div><h2>" + (uk ? "Короткий звіт" : "Krótki raport") + "</h2><p>" + (uk ? "Період: " : "Okres: ") + period + " · " + (uk ? "порівняння з попереднім таким самим періодом" : "porównanie z poprzednim takim samym okresem") + "</p></div><button type=\"button\" class=\"hp-button\" data-close-report>" + (uk ? "Закрити" : "Zamknij") + "</button></div><div class=\"hp-report-metrics\">" + metricHtml + "</div><ul class=\"hp-report-findings\">" + findings.join("") + "</ul><p class=\"hp-report-note\">" + (uk ? "Це анонімні відвідування та кліки, а не підтверджені замовлення. Звіт враховує лише дані після згоди на аналітику." : "To anonimowe wizyty i kliknięcia, a nie potwierdzone zamówienia. Raport uwzględnia dane po zgodzie na analitykę.") + "</p></section>";
  }
  function renderAnalytics() {
    const events = analyticsEvents,
      pageViews = events.filter((e) => e.event_type === "page_view"),
      unique = new Set(pageViews.map((e) => e.visitor_id)).size,
      productViews = events.filter((e) => e.event_type === "product_view"),
      telegram = events.filter((e) => e.event_type === "telegram_click"),
      catalogClicks = events.filter((e) => e.event_type === "catalog_click"),
      channelClicks = telegram.filter(
        (e) => e.destination === "telegram_channel",
      ),
      contactClicks = telegram.filter(
        (e) => e.destination === "telegram_contact",
      ),
      productTelegramClicks = telegram.filter(
        (e) => e.destination === "telegram_product",
      ),
      cartEvents = events.filter((e) => e.event_type === "cart_add"),
      compareEvents = events.filter((e) => e.event_type === "compare_add"),
      bundleEvents = events.filter((e) => e.event_type === "bundle_select");
    const top = countBy(productViews, "product_id").slice(0, 8),
      sources = countBy(pageViews, "traffic_source").slice(0, 8),
      devices = countBy(pageViews, "device_type"),
      conversion = startFunnel(events).rate,
      transitions = [...telegram, ...catalogClicks].sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      ),
      destinations = countBy(transitions, "destination");
    const sourceLabel = (value) => {
      const source = String(value || "").toLowerCase();
      if (source.includes("tiktok")) return "TikTok";
      if (source.includes("facebook") || source === "fb") return "Facebook";
      if (source.includes("telegram") || source.includes("t.me")) return "Telegram";
      return t("sourceOther");
    };
    const interest = [...new Set([...products.map((p) => p.id), ...productViews.map((event) => Number(event.product_id)), ...telegram.map((event) => Number(event.product_id))].filter(Boolean))]
      .map((id) => {
        const viewed = productViews.filter((event) => Number(event.product_id) === id),
          orderClicks = telegram.filter((event) => Number(event.product_id) === id && event.destination === "telegram_order"),
          media = telegram.filter((event) => Number(event.product_id) === id && event.destination === "telegram_product").length,
          sourceCounts = new Map();
        viewed.forEach((event) => {
          const label = sourceLabel(event.traffic_source);
          sourceCounts.set(label, (sourceCounts.get(label) || 0) + 1);
        });
        const viewSessions = new Set(viewed.map((event) => event.session_id).filter(Boolean));
        const orderSessions = new Set(orderClicks.map((event) => event.session_id).filter(Boolean));
        const converted = [...viewSessions].filter((session) => orderSessions.has(session)).length;
        return { id, views: viewed.length, orders: orderClicks.length, media, noContact: viewSessions.size - converted, sourceCounts, rate: viewSessions.size ? Math.round(converted / viewSessions.size * 100) : 0 };
      })
      .sort((a, b) => b.views - a.views)
      ;
    const destinationLabel = (value) =>
      ({
        telegram_channel: t("destChannel"),
        catalog: t("destCatalog"),
        telegram_contact: t("destContact"),
        telegram_product: t("destProduct"),
        telegram_proof: lang==="uk"?"Запит фото й перевірки":"Prośba o zdjęcia i kontrolę",
        telegram_feedback: lang==="uk"?"Залишити відгук":"Prześlij opinię",
        telegram_price_watch: lang==="uk"?"Стеження за ціною":"Obserwacja ceny",
        telegram_reserve: lang==="uk"?"Бронювання":"Rezerwacja",
        telegram_order: t("destOrder"),
        telegram_cart_order: t("destCartOrder"),
      })[value] || t("destOther");
    const valueFor = (key, rows) => {
      const views = rows.filter((e) => e.event_type === "page_view"),
        telegramRows = rows.filter((e) => e.event_type === "telegram_click");
      if (key === "views") return views.length;
      if (key === "visitors")
        return new Set(views.map((e) => e.visitor_id)).size;
      if (key === "productViews")
        return rows.filter((e) => e.event_type === "product_view").length;
      if (key === "channelClicks")
        return telegramRows.filter((e) => e.destination === "telegram_channel")
          .length;
      if (key === "contactClicks")
        return telegramRows.filter((e) => e.destination === "telegram_contact")
          .length;
      if (key === "productTelegramClicks")
        return telegramRows.filter((e) => e.destination === "telegram_product")
          .length;
      if (key === "catalogClicks")
        return rows.filter((e) => e.event_type === "catalog_click").length;
      if (key === "cartAdds")
        return rows.filter((e) => e.event_type === "cart_add").length;
      if (key === "compareAdds")
        return rows.filter((e) => e.event_type === "compare_add").length;
      if (key === "bundleAdds")
        return rows.filter((e) => e.event_type === "bundle_select").length;
      if (key === "funnelConversion") return startFunnel(rows).rate;
      return 0;
    };
    const metrics = [
      ["views", t("views"), pageViews.length, "metricViewsDesc"],
      ["visitors", t("visitors"), unique, "metricVisitorsDesc"],
      [
        "productViews",
        t("productViews"),
        productViews.length,
        "metricProductViewsDesc",
      ],
      [
        "channelClicks",
        t("channelClicks"),
        channelClicks.length,
        "metricChannelClicksDesc",
      ],
      [
        "contactClicks",
        t("contactClicks"),
        contactClicks.length,
        "metricContactClicksDesc",
      ],
      [
        "productTelegramClicks",
        t("productTelegramClicks"),
        productTelegramClicks.length,
        "metricProductTelegramClicksDesc",
      ],
      [
        "catalogClicks",
        t("catalogClicks"),
        catalogClicks.length,
        "metricCatalogClicksDesc",
      ],
      [
        "funnelConversion",
        t("funnelConversion"),
        conversion,
        "metricFunnelConversionDesc",
      ],
      ["cartAdds", t("cartAdds"), cartEvents.length, "metricCartAddsDesc"],
      [
        "compareAdds",
        t("compareAdds"),
        compareEvents.length,
        "metricCompareAddsDesc",
      ],
      [
        "bundleAdds",
        t("bundleAdds"),
        bundleEvents.length,
        "metricBundleAddsDesc",
      ],
    ];
    const metric = ([key, label, value]) =>
      `<button type="button" class="hp-stat-card" data-stat-metric="${key}" aria-label="${esc(label)} — ${esc(t("openChart"))}"><span>${esc(label)}</span><strong>${key === "funnelConversion" ? `${value}%` : money(value)}</strong><small>${icon("chart-no-axes-column-increasing")}${t("openChart")}</small></button>`;
    const list = (items, labeler) =>
      items.length
        ? items
            .map(
              ([key, value]) =>
                `<span class="hp-stat-row"><span>${esc(labeler(key))}</span><b>${money(value)}</b></span>`,
            )
            .join("")
        : `<p class="hp-muted hp-small">${t("noAnalytics")}</p>`;
    const journeys = transitions.length
      ? transitions
          .slice(0, 10)
          .map((event) => {
            const visitor = String(event.visitor_id || "").slice(0, 8),
              source = event.traffic_source || t("directTraffic"),
              product = event.product_id
                ? products.find((p) => p.id === Number(event.product_id))
                    ?.name || `HMG-${String(event.product_id).padStart(3, "0")}`
                : "",
              when = new Date(event.created_at).toLocaleString(
                lang === "uk" ? "uk-UA" : "pl-PL",
                {
                  timeZone: "Europe/Warsaw",
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                },
              );
            return `<div class="hp-stat-row hp-stat-journey"><span><b>${esc(t("anonymousVisitor"))} ${esc(visitor)}</b><small>${esc(source)} → ${esc(destinationLabel(event.destination))}${product ? ` · ${esc(product)}` : ""}</small></span><time>${esc(when)}</time></div>`;
          })
          .join("")
      : `<p class="hp-muted hp-small">${t("noAnalytics")}</p>`;
    const buckets = () => analyticsBuckets(events, statsDates, statsDates.from === statsDates.to);
    const breakdowns = {
      destinations: {
        label: t("destinations"),
        description: t("metricDestinationsDesc"),
        items: destinations.map(([key, value]) => [
          destinationLabel(key),
          value,
        ]),
      },
      topProducts: {
        label: t("topProducts"),
        description: t("metricTopProductsDesc"),
        items: top.map(([id, value]) => [
          products.find((p) => p.id === Number(id))?.name ||
            `HMG-${String(id).padStart(3, "0")}`,
          value,
        ]),
      },
      productInterest: {
        label: t("productInterest"),
        description: t("productInterestDesc"),
        items: interest.map(({ id, views }) => [products.find((p) => p.id === id)?.name || `HMG-${String(id).padStart(3, "0")}`, views]),
      },
      trafficSources: {
        label: t("trafficSources"),
        description: t("metricSourcesDesc"),
        items: sources.map(([key, value]) => [
          key || t("directTraffic"),
          value,
        ]),
      },
      devices: {
        label: t("devices"),
        description: t("metricDevicesDesc"),
        items: devices.map(([key, value]) => [t(key) || key, value]),
      },
    };
    const breakdownPanel = (key, content) =>
      `<button type="button" class="hp-stat-panel hp-stat-panel-action" data-stat-metric="${key}"><span class="hp-stat-panel-title">${esc(breakdowns[key].label)}${icon("arrow-up-right")}</span><span class="hp-stat-list">${content}</span></button>`;
    const chartModal = () => {
      if (!statsMetric) return "";
      if (statsMetric.startsWith("product:")) {
        const id = Number(statsMetric.slice(8)),
          item = interest.find((row) => row.id === id);
        if (!item) return "";
        const label = productTitle(products.find((p) => p.id === id) || { name: `HMG-${id}` }),
          points = buckets().map((point) => ({
            ...point,
            views: point.rows.filter((event) => event.event_type === "product_view" && Number(event.product_id) === id).length,
            orders: point.rows.filter((event) => event.event_type === "telegram_click" && event.destination === "telegram_order" && Number(event.product_id) === id).length,
          })),
          max = Math.max(1, ...points.map((point) => point.views));
        const graph = points.some((point) => point.views || point.orders)
          ? `<div class="hp-time-chart hp-interest-chart" style="--hp-chart-columns:${points.length}">${points.map((point) => `<div class="hp-chart-column" title="${esc(point.label)}: ${point.views} / ${point.orders}"><b>${point.views}</b><i><em style="height:${Math.max(point.views ? 5 : 0, Math.round(point.views / max * 100))}%"></em></i><span>${esc(point.label)}</span><small>${point.orders} ${t("interestOrders")}</small></div>`).join("")}</div>`
          : `<p class="hp-muted">${t("chartEmpty")}</p>`;
        const sourcesForProduct = [...item.sourceCounts].map(([source, count]) => `<span>${esc(source)}: <b>${count}</b></span>`).join(" · ");
        return `<div class="hp-stat-modal-backdrop"><section class="hp-stat-modal" role="dialog" aria-modal="true" aria-labelledby="hp-chart-title"><button type="button" class="hp-stat-modal-close" id="hp-stat-close" aria-label="${t("chartClose")}">${icon("x")}</button><div class="hp-kicker">${t("analytics")}</div><h2 id="hp-chart-title">${esc(label)}</h2><p>${t("productInterestDetail")}</p><div class="hp-chart-summary"><span>${t("interestViews")}: ${item.views} · ${t("interestOrders")}: ${item.orders} · ${t("interestRate")}: ${item.rate}%</span></div><h3>${statsDates.from === statsDates.to ? t("chartByHour") : t("chartByDay")}</h3>${graph}<p class="hp-interest-sources"><b>${t("sourceBreakdown")}:</b> ${sourcesForProduct || t("noAnalytics")}</p></section></div>`;
      }
      const breakdown = breakdowns[statsMetric],
        metricConfig = metrics.find(([key]) => key === statsMetric);
      if (!breakdown && !metricConfig) return "";
      let label,
        description,
        value,
        graph,
        graphTitle = "";
      if (breakdown) {
        label = breakdown.label;
        description = breakdown.description;
        value = breakdown.items.reduce((sum, item) => sum + item[1], 0);
        const max = Math.max(1, ...breakdown.items.map((item) => item[1]));
        graph = breakdown.items.length
          ? `<div class="hp-breakdown-chart">${breakdown.items
              .map(
                ([name, amount]) =>
                  `<div><span title="${esc(name)}">${esc(name)}</span><i><em style="width:${Math.round((amount / max) * 100)}%"></em></i><b>${money(amount)}</b></div>`,
              )
              .join("")}</div>`
          : `<p class="hp-muted">${t("chartEmpty")}</p>`;
      } else {
        const [key, metricLabel, metricValue, descriptionKey] = metricConfig,
          points = buckets().map((point) => ({
            ...point,
            value: valueFor(key, point.rows),
          })),
          max = Math.max(1, ...points.map((point) => point.value)),
          suffix = key === "funnelConversion" ? "%" : "";
        label = metricLabel;
        description = t(descriptionKey);
        value = `${key === "funnelConversion" ? metricValue : money(metricValue)}${suffix}`;
        graphTitle = statsDates.from === statsDates.to ? t("chartByHour") : t("chartByDay");
        graph = points.some((point) => point.value)
          ? `<div class="hp-time-chart" style="--hp-chart-columns:${points.length}">${points
              .map(
                (point) =>
                  `<div class="hp-chart-column" title="${esc(point.label)}: ${point.value}${suffix}"><b>${point.value}${suffix}</b><i><em style="height:${Math.max(point.value ? 5 : 0, Math.round((point.value / max) * 100))}%"></em></i><span>${esc(point.label)}</span></div>`,
              )
              .join("")}</div>`
          : `<p class="hp-muted">${t("chartEmpty")}</p>`;
      }
      return `<div class="hp-stat-modal-backdrop"><section class="hp-stat-modal" role="dialog" aria-modal="true" aria-labelledby="hp-chart-title"><button type="button" class="hp-stat-modal-close" id="hp-stat-close" aria-label="${t("chartClose")}">${icon("x")}</button><div class="hp-kicker">${t("analytics")}</div><h2 id="hp-chart-title">${esc(label)}</h2><p>${esc(description)}</p><div class="hp-chart-summary"><span>${t("chartTotal")}</span><strong>${value}</strong></div>${graphTitle ? `<h3>${graphTitle}</h3>` : ""}${graph}</section></div>`;
    };
    q("#hp-content").innerHTML =
      `${adminNav("stats")}<div class="hp-intro hp-stats-head"><div><h1>${t("analyticsTitle")}</h1><span class="hp-muted">${t("analyticsSub")}</span><small>${t("analyticsClickHint")}</small><button type="button" class="hp-button hp-primary" data-generate-report ${statsLoading || reportLoading ? "disabled" : ""}>${lang === "uk" ? "Звіт" : "Raport"}</button></div><div class="hp-range-tabs" role="group" aria-label="${t("analyticsTitle")}">${[
        [1, lang === "uk" ? "Сьогодні" : "Dzisiaj"],
        ["yesterday", lang === "uk" ? "Вчора" : "Wczoraj"],
        [7, t("week")],
        [30, t("month")],
      ]
        .map(
          ([days, label]) =>
            `<button type="button" class="hp-button ${statsRange === days ? "hp-primary" : ""}" data-stats-range="${days}" ${statsLoading || reportLoading ? "disabled" : ""}>${label}</button>`,
        )
        .join("")}</div></div><section class="hp-stats-date-panel"><form id="hp-stats-date-form"><fieldset ${statsLoading || reportLoading ? "disabled" : ""}><label class="hp-field">${lang === "uk" ? "Від дати" : "Od daty"}<input type="date" name="from" value="${statsDates.from}" max="${warsawDate()}" required></label><label class="hp-field">${lang === "uk" ? "До дати включно" : "Do daty włącznie"}<input type="date" name="to" value="${statsDates.to}" max="${warsawDate()}" required></label><button type="submit" class="hp-button hp-primary">${lang === "uk" ? "Показати" : "Pokaż"}</button></fieldset><p id="hp-stats-date-error" class="hp-alert" role="alert"></p></form><p class="hp-stats-period" role="status"><strong>${analyticsPeriodLabel(statsDates,lang)}</strong><span>${lang === "uk" ? "Час Варшави · останній день включено; сьогодні — до поточного часу." : "Czas Warszawy · ostatni dzień wliczony; dziś — do bieżącej chwili."}</span></p></section>${
        statsLoading
          ? `<div class="hp-empty">${t("loading")}</div>`
          : statsError
            ? `<div class="hp-empty">${t("error")}</div>`
            : `${renderAnalyticsOverview({events,range:statsDates,metric:statsTrendMetric,lang})}${reportOpen ? (reportLoading ? `<section class="hp-stat-panel">${t("loading")}</section>` : reportError ? `<section class="hp-stat-panel">${t("error")}</section>` : renderAdminReport(analyticsReport)) : ""}<div class="hp-stat-grid">${metrics.map(metric).join("")}</div><section class="hp-stat-panel hp-daily-stats"><h2>${lang === "uk" ? "Статистика за днями" : "Statystyki dzienne"}</h2><p class="hp-stat-panel-desc">${lang === "uk" ? "Натисни дату, щоб подивитися лише цей день. Звернення — кліки контакту чи замовлення, не підтверджені покупки." : "Kliknij datę, aby zobaczyć tylko ten dzień. Kontakty to kliknięcia kontaktu lub zamówienia, nie potwierdzone zakupy."}</p><div class="hp-daily-stats-scroll"><table><thead><tr><th>${lang === "uk" ? "Дата" : "Data"}</th><th>${t("visitors")}</th><th>${lang === "uk" ? "Перегляди сайту" : "Wyświetlenia strony"}</th><th>${t("productViews")}</th><th>${lang === "uk" ? "Звернення в Telegram" : "Kontakty w Telegramie"}</th></tr></thead><tbody>${dailyAnalytics(events,statsDates).reverse().map(day=>`<tr><th><button type="button" class="hp-button" data-stats-date="${day.date}">${analyticsDateLabel(day.date,lang)}</button></th><td>${day.visitors}</td><td>${day.pageViews}</td><td>${day.productViews}</td><td>${day.contactClicks}</td></tr>`).join("")}</tbody></table></div></section><div class="hp-stat-sections">${breakdownPanel("destinations", list(destinations, destinationLabel))}${breakdownPanel(
                "topProducts",
                list(
                  top,
                  (id) =>
                    products.find((p) => p.id === Number(id))?.name ||
                    `HMG-${String(id).padStart(3, "0")}`,
                ),
              )}${breakdownPanel(
                "trafficSources",
                list(sources, (source) => source || t("directTraffic")),
              )}${breakdownPanel(
                "devices",
                list(devices, (type) => t(type) || type),
              )}<section class="hp-stat-panel hp-stat-recent"><h3>${t("recentTransitions")}</h3><p class="hp-stat-panel-desc">${t("recentTransitionsDesc")}</p>${journeys}</section></div>${chartModal()}`
      }`;
    (q(".hp-analytics-overview") || q(".hp-stats-date-panel")).insertAdjacentHTML("afterend", `<section class="hp-tracking-links"><strong>${t("trackingLinks")}</strong><p>${t("trackingLinksHint")}</p><div>${["tiktok", "facebook", "telegram"].map((source) => `<button type="button" class="hp-button" data-landing-social="${source}">${icon("copy")}${t("share" + source[0].toUpperCase() + source.slice(1))}</button>`).join("")}</div></section>`);
    q(".hp-tracking-links p")?.insertAdjacentHTML("afterend",`<label class="hp-field">${lang==='uk'?'Мітка кампанії, наприклад winter_26':'Nazwa kampanii, np. winter_26'}<input type="text" id="hm-campaign" maxlength="64" placeholder="utm_campaign"></label>`);
    if(owner && admin && !statsLoading && !statsError && db.currentUserId){
      const journal=document.createElement("details");
      journal.className="hp-form-section";
      journal.style.cssText="margin:14px 0;padding:14px;border:1px solid #8885;border-radius:16px;min-width:0";
      q(".hp-stats-date-panel").after(journal);
      mountSales(journal,events,products,statsDates,lang,db.currentUserId,db);
    }
    if (!statsLoading && !statsError) q("#hp-content").insertAdjacentHTML("beforeend", `<section class="hp-interest"><button type="button" class="hp-interest-title" data-stat-metric="productInterest"><span><strong>${t("productInterest")}</strong><small>${t("productInterestDesc")}</small></span>${icon("chart-no-axes-column-increasing")}</button><div class="hp-interest-scroll"><table><thead><tr><th>${t("name")}</th><th>${t("interestViews")}</th><th>${t("interestOrders")}</th><th>${t("interestChannel")}</th><th title="${esc(t("interestNoContactDesc"))}">${t("interestNoContact")}</th><th>${t("interestRate")}</th><th>${t("sourceBreakdown")}</th></tr></thead><tbody>${interest.length ? interest.map(({ id, views, orders, media, noContact, rate, sourceCounts }) => `<tr><th><button type="button" class="hp-interest-product" data-stat-metric="product:${id}">${esc(productTitle(products.find((p) => p.id === id) || { name: `HMG-${id}` }))}${icon("chart-no-axes-column-increasing")}</button></th><td>${views}</td><td>${orders}</td><td>${media}</td><td>${noContact}</td><td>${rate}%</td><td>${[...sourceCounts].map(([source, count]) => `${esc(source)} ${count}`).join(" · ") || "—"}</td></tr>`).join("") : `<tr><td colspan="7">${t("noAnalytics")}</td></tr>`}</tbody></table></div></section>`);
    refreshIcons();
  }
  const icons = [
    "laptop",
    "smartphone",
    "tablet",
    "headphones",
    "watch",
    "monitor",
    "glasses",
    "gamepad-2",
  ];
  const commonChoices = {
    condition: [
      "Новий / Nowy",
      "Як новий / Jak nowy",
      "Ідеальний / Idealny",
      "Дуже добрий / Bardzo dobry",
      "Добрий / Dobry",
      "Задовільний / Dostateczny",
    ],
    warranty: [
      "Без гарантії / Bez gwarancji",
      "1 місяць / 1 miesiąc",
      "3 місяці / 3 miesiące",
      "6 місяців / 6 miesięcy",
      "12 місяців / 12 miesięcy",
      "24 місяці / 24 miesiące",
    ],
  };
  const categoryChoices = [
    {
      brand: [
        "Acer",
        "Apple",
        "ASUS",
        "Dell",
        "Fujitsu",
        "HP",
        "Huawei",
        "Lenovo",
        "Microsoft",
        "MSI",
        "Razer",
        "Samsung",
      ],
      cpu: [
        "Intel Core i3",
        "Intel Core i5",
        "Intel Core i7",
        "Intel Core i9",
        "Intel Core Ultra 5",
        "Intel Core Ultra 7",
        "Intel Core Ultra 9",
        "Intel Celeron",
        "Intel Pentium",
        "Intel N-series",
        "AMD Ryzen 3",
        "AMD Ryzen 5",
        "AMD Ryzen 7",
        "AMD Ryzen 9",
        "Apple M1",
        "Apple M1 Pro",
        "Apple M1 Max",
        "Apple M2",
        "Apple M2 Pro",
        "Apple M2 Max",
        "Apple M3",
        "Apple M3 Pro",
        "Apple M3 Max",
        "Apple M4",
        "Apple M4 Pro",
        "Apple M4 Max",
      ],
      generation: [
        "Intel 4th Gen",
        "Intel 5th Gen",
        "Intel 6th Gen",
        "Intel 7th Gen",
        "Intel 8th Gen",
        "Intel 9th Gen",
        "Intel 10th Gen",
        "Intel 11th Gen",
        "Intel 12th Gen",
        "Intel 13th Gen",
        "Intel 14th Gen",
        "Intel Core Ultra Series 1",
        "Intel Core Ultra Series 2",
        "AMD Ryzen 3000",
        "AMD Ryzen 4000",
        "AMD Ryzen 5000",
        "AMD Ryzen 6000",
        "AMD Ryzen 7000",
        "AMD Ryzen 8000",
        "Apple M1",
        "Apple M2",
        "Apple M3",
        "Apple M4",
      ],
      ram: ["4", "8", "12", "16", "24", "32", "48", "64", "96", "128"],
      ssd: ["128", "256", "512", "1024", "2048", "4096"],
      gpu: [
        "Intel HD Graphics",
        "Intel UHD Graphics",
        "Intel Iris Plus",
        "Intel Iris Xe",
        "Intel Arc Graphics",
        "AMD Radeon Graphics",
        "AMD Radeon Vega",
        "NVIDIA GeForce MX250",
        "NVIDIA GeForce MX450",
        "NVIDIA GeForce GTX 1050",
        "NVIDIA GeForce GTX 1650",
        "NVIDIA GeForce GTX 1660 Ti",
        "NVIDIA GeForce RTX 2050",
        "NVIDIA GeForce RTX 2060",
        "NVIDIA GeForce RTX 2070",
        "NVIDIA GeForce RTX 2080",
        "NVIDIA GeForce RTX 3050",
        "NVIDIA GeForce RTX 3060",
        "NVIDIA GeForce RTX 3070",
        "NVIDIA GeForce RTX 3080",
        "NVIDIA GeForce RTX 4050",
        "NVIDIA GeForce RTX 4060",
        "NVIDIA GeForce RTX 4070",
        "NVIDIA GeForce RTX 4080",
        "NVIDIA GeForce RTX 4090",
        "NVIDIA Quadro M1000M",
        "NVIDIA Quadro M1200",
        "NVIDIA Quadro M2000M",
        "NVIDIA Quadro M2200",
        "NVIDIA Quadro P500",
        "NVIDIA Quadro P600",
        "NVIDIA Quadro P1000",
        "NVIDIA Quadro P2000",
        "NVIDIA Quadro P3000",
        "NVIDIA Quadro P4000",
        "NVIDIA Quadro P5000",
        "NVIDIA Quadro T500",
        "NVIDIA Quadro T600",
        "NVIDIA Quadro T1000",
        "NVIDIA Quadro T2000",
        "NVIDIA RTX A1000",
        "NVIDIA RTX A2000",
        "NVIDIA RTX A3000",
        "NVIDIA RTX A4000",
        "NVIDIA RTX A5000",
        "Apple integrated GPU",
      ],
      screen: [
        "11.6",
        "12.0",
        "12.3",
        "12.5",
        "13.0",
        "13.3",
        "13.5",
        "14.0",
        "14.5",
        "15.0",
        "15.6",
        "16.0",
        "16.1",
        "17.0",
        "17.3",
        "18.0",
      ],
    },
    {
      brand: [
        "Apple",
        "Samsung",
        "Google",
        "Xiaomi",
        "Redmi",
        "POCO",
        "OnePlus",
        "Motorola",
        "Huawei",
        "Honor",
        "OPPO",
        "Realme",
        "Nokia",
        "Sony",
        "ASUS",
        "Nothing",
        "Oukitel",
      ],
      cpu: [
        "Apple A13",
        "Apple A14",
        "Apple A15",
        "Apple A16",
        "Apple A17 Pro",
        "Apple A18",
        "Snapdragon 6 series",
        "Snapdragon 7 series",
        "Snapdragon 8 Gen 1",
        "Snapdragon 8 Gen 2",
        "Snapdragon 8 Gen 3",
        "Snapdragon 8 Elite",
        "Samsung Exynos",
        "MediaTek Helio",
        "MediaTek Dimensity",
        "Google Tensor",
      ],
      ram: ["2", "3", "4", "6", "8", "12", "16", "24"],
      ssd: ["32", "64", "128", "256", "512", "1024", "2048"],
      screen: [
        "4.7",
        "5.4",
        "5.8",
        "6.1",
        "6.2",
        "6.3",
        "6.4",
        "6.5",
        "6.6",
        "6.7",
        "6.8",
        "6.9",
        "7.6",
      ],
      os: ["Android", "iOS", "HarmonyOS"],
      sim: ["Nano-SIM", "Dual SIM", "eSIM", "Nano-SIM + eSIM", "Dual eSIM"],
      battery: ["Менше 80%", "80–84%", "85–89%", "90–94%", "95–99%", "100%"],
    },
    {
      brand: [
        "Apple",
        "Samsung",
        "Lenovo",
        "Microsoft",
        "Huawei",
        "Xiaomi",
        "Redmi",
        "Honor",
        "OPPO",
        "Realme",
        "Amazon",
        "TCL",
        "ASUS",
        "Acer",
      ],
      cpu: [
        "Apple M1",
        "Apple M2",
        "Apple M3",
        "Apple M4",
        "Apple A-series",
        "Snapdragon 6 series",
        "Snapdragon 7 series",
        "Snapdragon 8 series",
        "Samsung Exynos",
        "MediaTek Helio",
        "MediaTek Dimensity",
        "Intel Core i3",
        "Intel Core i5",
        "Intel Core i7",
      ],
      ram: ["2", "3", "4", "6", "8", "12", "16", "24", "32"],
      ssd: ["32", "64", "128", "256", "512", "1024", "2048"],
      screen: [
        "7.0",
        "8.0",
        "8.3",
        "9.0",
        "10.1",
        "10.2",
        "10.4",
        "10.9",
        "11.0",
        "12.4",
        "12.9",
        "13.0",
        "14.6",
      ],
      os: ["Android", "iPadOS", "Windows", "HarmonyOS", "Fire OS"],
      sim: [
        "Wi-Fi only",
        "Wi-Fi + Cellular",
        "Nano-SIM",
        "eSIM",
        "Nano-SIM + eSIM",
      ],
      battery: ["Менше 80%", "80–84%", "85–89%", "90–94%", "95–99%", "100%"],
    },
    {
      brand: [
        "Apple",
        "Samsung",
        "Sony",
        "JBL",
        "Bose",
        "Sennheiser",
        "Marshall",
        "Beats",
        "Huawei",
        "Xiaomi",
        "Redmi",
        "Anker Soundcore",
        "Logitech",
        "HyperX",
        "SteelSeries",
        "Razer",
      ],
      type: [
        "TWS",
        "Вкладиші / Douszne",
        "Внутрішньоканальні / Dokanałowe",
        "Накладні / Nauszne",
        "Повнорозмірні / Wokółuszne",
        "Дротові 3.5 mm",
        "USB-C",
        "Lightning",
        "Ігрова гарнітура / Gaming",
      ],
      noise: ["ANC", "Пасивне / Pasywne", "Без шумозаглушення / Brak"],
    },
    {
      brand: [
        "Apple",
        "Samsung",
        "Garmin",
        "Huawei",
        "Xiaomi",
        "Amazfit",
        "Google",
        "Fitbit",
        "Polar",
        "PRIME",
        "Suunto",
        "OnePlus",
        "Honor",
      ],
      compatibility: [
        "iPhone / iOS",
        "Android",
        "iOS + Android",
        "Samsung Galaxy",
      ],
      gps: ["Є / Tak", "Немає / Nie"],
      lte: ["Є / Tak", "Немає / Nie"],
    },
    {
      brand: [
        "Acer",
        "AOC",
        "Apple",
        "ASUS",
        "BenQ",
        "Dell",
        "Gigabyte",
        "HP",
        "Huawei",
        "Lenovo",
        "LG",
        "MSI",
        "Philips",
        "Samsung",
        "ViewSonic",
        "Xiaomi",
      ],
      screen: [
        "21.5",
        "22",
        "23.8",
        "24",
        "24.5",
        "25",
        "27",
        "28",
        "29",
        "31.5",
        "32",
        "34",
        "38",
        "40",
        "42",
        "43",
        "49",
      ],
      resolution: [
        "1920×1080 Full HD",
        "1920×1200 WUXGA",
        "2560×1080 UltraWide",
        "2560×1440 QHD",
        "3440×1440 UWQHD",
        "3840×2160 4K UHD",
        "5120×1440 Dual QHD",
        "5120×2160 5K2K",
        "5120×2880 5K",
      ],
      hz: ["60", "75", "100", "120", "144", "165", "180", "240", "360", "480"],
    },
    {
      brand: ["Не вказано / Nie podano"],
      type: ["Розумні окуляри / Inteligentne okulary", "Bluetooth-трекер / Tracker Bluetooth"],
      compatibility: ["Apple Find My", "Android + iPhone"],
      bluetooth: ["5.2", "5.3", "5.4"],
    },
    CONSOLE_CHOICES,
  ];
  for(const language of ['uk','pl'])for(const key of ['consolePlatform','consoleStorage','consoleEdition','discDrive'])dict[language][key]=deviceFieldLabel(key,language,'console');
  Object.assign(dict.uk, {
    salePrice: "Акційна ціна, zł", salePriceHelp: "Точна сума зі знижкою. Залиш порожньою для розрахунку за відсотком.",
    salePriceInvalid: "Акційна ціна має бути меншою за звичайну, не нижчою за 1% від неї та мати до 2 знаків після коми.",
    autonomy: "Автономність", bluetooth: "Bluetooth", weight: "Вага", dimensions: "Розміри",
    activity: "Журнал змін", activitySub: "Хто, коли й що змінив у товарах і відгуках. Видно тільки власнику.",
    dailyPicks: "Рекомендуємо сьогодні",
    dailyPicksDuration: "Як довго показувати", dailyPicksToday: "До кінця сьогодні",
    dailyPicks24h: "24 години", dailyPicks3d: "3 дні", dailyPicks7d: "7 днів",
    dailyPicksCustom: "Своя дата й час", dailyPicksUntil: "Показувати до", dailyPicksWarsaw: "час Варшави",
    dailyPicksScheduleHelp: "Дата й час — за Варшавою. Після цього терміну блок автоматично зникне. Для продовження зміни термін і збережи.",
    dailyPicksExpiryInvalid: "Вкажи майбутню дату й час. Під час переведення годинника обери однозначний час, наприклад 04:00.", dailyPicksSub: "До 2 товарів на головній сторінці. Ти обираєш, скільки часу їх показувати.",
    dailyPicksPublicSub: "Ці моделі ми радимо подивитися першими.", dailyPicksPublished: "Зараз опубліковано на сайті", dailyPicksNothingPublished: "Наразі на головній немає рекомендацій.",
    dailyPicksConfirmed: "Збережено й перевірено на сайті.", dailyPicksSaved: "Збережено ✓", dailyPicksSaveError: "Не вдалося підтвердити збереження. Онови сторінку й перевір вибір.",
    dailyPicksHelp: "Вибери до двох товарів у наявності, задай термін і збережи. Щоб прибрати блок одразу, зніми обидві галочки й збережи.",
    dailyPicksSave: "Зберегти рекомендації", dailyPicksCount: "Вибрано", dailyPicksEmpty: "Сьогодні рекомендації ще не вибрані.",
    dailyPicksLimit: "Можна вибрати не більше двох товарів.", dailyPicksUnavailable: "Один із товарів уже недоступний. Перевір вибір.",
    activityRecommendation: "рекомендації дня", activityPickIds: "Рекомендовані товари", activityPickDate: "Дата",
    activityNew: "Додано", activityUpdate: "Змінено", activityDelete: "Видалено",
    activitySettings: "налаштування", activityProduct: "товар", activityReview: "відгук", activityEmpty: "Змін поки немає.",
    activityError: "Не вдалося завантажити журнал.", activitySystem: "Система",
    activityOld: "Було", activityNow: "Стало", activityPhotos: "Фото", activityOther: "Характеристики",
  });
  Object.assign(dict.pl, {
    salePrice: "Cena promocyjna, zł", salePriceHelp: "Dokładna cena po rabacie. Zostaw puste, aby obliczać rabat procentowo.",
    salePriceInvalid: "Cena promocyjna musi być niższa od regularnej, wynosić co najmniej 1% tej ceny i mieć do 2 miejsc po przecinku.",
    autonomy: "Czas pracy", bluetooth: "Bluetooth", weight: "Waga", dimensions: "Wymiary",
    activity: "Historia zmian", activitySub: "Kto, kiedy i co zmienił w produktach i opiniach. Widoczne tylko dla właściciela.",
    dailyPicks: "Polecamy dziś",
    dailyPicksDuration: "Jak długo wyświetlać", dailyPicksToday: "Do końca dzisiejszego dnia",
    dailyPicks24h: "24 godziny", dailyPicks3d: "3 dni", dailyPicks7d: "7 dni",
    dailyPicksCustom: "Własna data i godzina", dailyPicksUntil: "Wyświetlaj do", dailyPicksWarsaw: "czas warszawski",
    dailyPicksScheduleHelp: "Data i godzina według czasu warszawskiego. Po tym terminie sekcja zniknie automatycznie. Aby przedłużyć, zmień termin i zapisz.",
    dailyPicksExpiryInvalid: "Podaj przyszłą datę i godzinę. W dniu zmiany czasu wybierz jednoznaczną godzinę, np. 04:00.", dailyPicksSub: "Do 2 produktów na stronie głównej. Ty decydujesz, jak długo będą widoczne.",
    dailyPicksPublicSub: "Te modele warto zobaczyć w pierwszej kolejności.", dailyPicksPublished: "Teraz opublikowane na stronie", dailyPicksNothingPublished: "Obecnie na stronie głównej nie ma polecanych produktów.",
    dailyPicksConfirmed: "Zapisano i potwierdzono na stronie.", dailyPicksSaved: "Zapisano ✓", dailyPicksSaveError: "Nie udało się potwierdzić zapisu. Odśwież stronę i sprawdź wybór.",
    dailyPicksHelp: "Wybierz do dwóch dostępnych produktów, ustaw termin i zapisz. Aby od razu ukryć sekcję, odznacz oba produkty i zapisz.",
    dailyPicksSave: "Zapisz rekomendacje", dailyPicksCount: "Wybrano", dailyPicksEmpty: "Na dziś nie wybrano jeszcze rekomendacji.",
    dailyPicksLimit: "Można wybrać maksymalnie dwa produkty.", dailyPicksUnavailable: "Jeden z produktów jest już niedostępny. Sprawdź wybór.",
    activityRecommendation: "rekomendacje dnia", activityPickIds: "Polecane produkty", activityPickDate: "Data",
    activityNew: "Dodano", activityUpdate: "Zmieniono", activityDelete: "Usunięto",
    activitySettings: "ustawienia", activityProduct: "produkt", activityReview: "opinię", activityEmpty: "Brak zmian.",
    activityError: "Nie udało się pobrać historii.", activitySystem: "System",
    activityOld: "Było", activityNow: "Jest", activityPhotos: "Zdjęcia", activityOther: "Parametry",
  });
  const initialParams = new URLSearchParams(location.search),
    adminRoute = initialParams.get("admin"),
    startRoute = /^\/start\/?$/.test(location.pathname),
    initialRoute = currentRoute();
  let products = [],
    reviews = [];
  let lang = initialRoute.lang || readLocal("hmg-language", "uk"),
    view =
      db.authCallback || adminRoute !== null
        ? adminRoute === "stats"
          ? "stats"
          : adminRoute === "reviews"
            ? "reviews"
          : adminRoute === "activity"
              ? "activity"
            : adminRoute === "picks"
              ? "picks"
            : "admin"
        : initialParams.has("product") || initialRoute.view === "detail"
          ? "detail"
          : startRoute || initialRoute.view === "start"
            ? "start"
            : initialRoute.view === "catalog" ? "catalog" : "home",
    cat = initialRoute.cat ?? -1,
    search = "",
    sort = "newest",
    filters = {},
    catalogScroll = 0,
    cart = readLocal("hmg-cart", []),
    compare = readLocal("hmg-compare", []),
    compareDifferences = false,
    productOptions = null,
    selected = initialRoute.id || Number(initialParams.get("product")) || 1,
    editId = null,
    formImages = [],
    editReviewId = null,
    reviewImage = null,
    dailyPicks = [],
    dailyPicksDate = "",
    dailyPicksExpiry = "",
    draftPicks = [],
    draftPicksPeriod = "today",
    draftPicksUntil = "",
    admin = false,
    owner = false,
    auditRows = [],
    auditLoading = false,
    auditError = false,
    busy = false,
    loading = true,
    loadError = false,
    passwordSetup = db.authCallback,
    analyticsEvents = [],
    analyticsReport = null,
    reportLoading = false,
    reportError = false,
    statsRange = 7,
    statsDates = presetAnalyticsDates(7),
    statsMetric = "",
    statsTrendMetric = "visitors",
    statsLoading = false,
    statsError = false,
    reportOpen = false;
  let analyticsLoadGeneration = 0;
  if (view === "stats" && initialParams.has("from") && initialParams.has("to")) {
    try { statsDates = validateAnalyticsDates({from:initialParams.get("from"),to:initialParams.get("to")}); statsRange = 0; } catch {}
  }
  if (!["uk", "pl"].includes(lang)) lang = "uk";
  if (!Array.isArray(cart)) cart = [];
  if (!Array.isArray(compare)) compare = [];
  const savedOptions = {bundles: {}, upgrades: {}};
  const storedBundles = readLocal("hmg-bundles", {}), storedUpgrades = readLocal("hmg-upgrades", {});
  for (const id of cart) {
    if (!Number.isInteger(id)) continue;
    if (typeof storedBundles?.[id] === "string") savedOptions.bundles[id] = storedBundles[id];
    if (storedUpgrades?.[id] && typeof storedUpgrades[id] === "object") savedOptions.upgrades[id] = storedUpgrades[id];
  }
  const t = (k) => dict[lang][k];
  const chargerLabel = (value) => ({
    adapter: t("chargerAdapter"),
    cable: t("chargerCable"),
    none: t("chargerNone"),
  })[value] || "";
  const esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const money = (n) => {
    const value = Number(n);
    return new Intl.NumberFormat(lang === "uk" ? "uk-UA" : "pl-PL", {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(value);
  };
  const icon = (n) =>
    typeof lucide === 'undefined' && ['heart','search','shopping-bag','columns-2','sliders-horizontal','send'].includes(n) ?
      glyph(({'heart':'saved','shopping-bag':'cart','columns-2':'compare','sliders-horizontal':'adjust','send':'channel'})[n]||n) :
    typeof lucide !== "undefined"
      ? `<i data-lucide="${n}" aria-hidden="true"></i>`
      : `<span aria-hidden="true">${{ plus: "+", check: "✓", x: "×", "arrow-left": "←", "shopping-bag": "＋", pencil: "✎", copy: "⧉", "trash-2": "×", send: "↗", "message-circle": "↗", "sliders-horizontal": "≡" }[n] || "◇"}</span>`;
  const purposeKey = (k) => "purpose" + k[0].toUpperCase() + k.slice(1),
    benefitKey = (k) => "benefit" + k[0].toUpperCase() + k.slice(1),
    bundleKey = (k) => "bundle" + k[0].toUpperCase() + k.slice(1);
  function checkGroup(name, label, codes, selected, keyFn) {
    const chosen = csv(selected);
    return `<fieldset class="hp-field hp-wide hp-check-group"><legend>${label}</legend><div>${codes.map((code) => `<label><input type="checkbox" name="${name}" value="${code}" ${chosen.includes(code) ? "checked" : ""}><span>${t(keyFn(code))}</span></label>`).join("")}</div></fieldset>`;
  }
  function socialUrl(id, source) {
    const url = new URL(location.origin);
    url.searchParams.set("product", id);
    url.searchParams.set("utm_source", source);
    url.searchParams.set("utm_medium", "social");
    return url.toString();
  }
  function landingUrl(source) {
    const url = new URL(source === "tiktok" ? "/start" : "/", location.origin);
    url.searchParams.set("utm_source", source);
    url.searchParams.set("utm_medium", "social");
    return url.toString();
  }
  function saveCartOptions() {
    for (const options of [savedOptions.bundles, savedOptions.upgrades]) {
      for (const id of Object.keys(options)) if (!cart.includes(Number(id))) delete options[id];
    }
    writeLocal("hmg-bundles", savedOptions.bundles);
    writeLocal("hmg-upgrades", savedOptions.upgrades);
  }
  function applyProductOptions() {
    const {id,bundles,upgrades} = productOptions;
    savedOptions.bundles[id] = bundles;
    savedOptions.upgrades[id] = {...upgrades};
    productOptions.editing = true;
    saveCartOptions();
  }
  function cartConfig(p) {
    return configuration(p,savedOptions.bundles[p.id],savedOptions.upgrades[p.id],lang);
  }
  function selectedConfig(p) {
    return view === "detail" && productOptions?.id === p.id
      ? configuration(p,productOptions.bundles,productOptions.upgrades,lang)
      : cartConfig(p);
  }
  function needsCartUpdate(p) {
    if (!cart.includes(p.id) || productOptions?.editing) return false;
    const saved = cartConfig(p), current = selectedConfig(p);
    return saved.upgrades.ram !== current.upgrades.ram || saved.upgrades.ssd !== current.upgrades.ssd ||
      saved.bundles.length !== current.bundles.length || current.bundles.some(k=>!saved.bundles.includes(k));
  }
  function bundleExtra(id) {const p=products.find(p=>p.id===id);return p?Math.round((selectedConfig(p).total-effectivePrice(p))*100)/100:0;}
  function stockQty(p) {
    const value = Number(p.quantity);
    return Number.isFinite(value) && p.quantity !== "" ? value : 1;
  }
  function productTitle(p) {
    const title = String(p.name || "")
      .replace(
        /\s+(?:—\s*)?(?:Intel\s+(?:Core|Xeon)|Core\s+i[3579]|Xeon|i[3579](?:-\d+gen)?|Apple\s+M[1-4]|M[1-4](?:\s+(?:Pro|Max))?)\b.*$/i,
        "",
      )
      .replace(/\s{2,}/g, " ")
      .trim()
      .replace(/[\/|·]+$/, "")
      .trim();
    return title || p.name;
  }
  function localizedValue(value) {
    return localizedSpecValue(value,lang);
  }
  function productHighlights(p) {
    const highlights = [];
    if (p.condition) highlights.push(`${t("conditionShort")}: ${localizedValue(p.condition)}`);
    if (p.warranty) highlights.push(`${t("warrantyShort")}: ${localizedValue(p.warranty)}`);
    const benefits = csv(p.benefits);
    if (benefits.includes("touch")) highlights.push(t("benefitTouch"));
    if (benefits.includes("keyboard")) highlights.push(t("benefitKeyboard"));
    if (p.purposes) highlights.push(...csv(p.purposes).slice(0, 2).map((code) => t(purposeKey(code))));
    return highlights.filter(Boolean);
  }
  function cpuLevel(p) {
    const intel = String(p.cpu || "").match(/\bi([3579])\b/i),
      intelGeneration = String(p.generation || "").match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*gen\b/i);
    if (intel && intelGeneration) return { family: `intel-${intelGeneration[1]}`, rank: Number(intel[1]) };
    const apple = String(p.cpu || "").match(/\bM([1-4])(?:\s+(Pro|Max|Ultra))?\b/i);
    if (apple) return { family: `apple-${apple[1]}`, rank: { pro: 2, max: 3, ultra: 4 }[apple[2]?.toLowerCase()] || 1 };
    return null;
  }
  function reviewsBlock(limit = 6) {
    const list = reviews.filter((r) => r.is_published).slice(0, limit);
    if (!list.length) return view==='home'?feedbackLink(lang,icon,esc):"";
    return `<section class="hp-home-section hm-shop-reviews" id="hm-shop-reviews" tabindex="-1"><div class="hp-section-title"><h2>${lang==="uk"?"Відгуки про магазин":"Opinie o sklepie"}</h2></div><div class="hp-review-grid">${list.map((r) => `<article class="hp-review">${r.image_path ? `<a class="hp-review-image" href="${esc(db.photoUrl(r.image_path))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(t("reviewPhoto"))}: ${esc(r.customer_name)}"><img src="${esc(db.photoUrl(r.image_path))}" alt="${esc(t("reviewPhoto"))}: ${esc(r.customer_name)}" loading="lazy"></a>` : ""}<div class="hp-stars" aria-label="${r.rating}/5">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div>${(lang === "uk" ? r.text_uk : r.text_pl) || r.text_uk || r.text_pl ? `<p>${esc((lang === "uk" ? r.text_uk : r.text_pl) || r.text_uk || r.text_pl)}</p>` : ""}<b>${esc(r.customer_name)}</b>${r.purchased_model ? `<small class="hp-review-model">${t("purchasedModel")}: ${esc(r.purchased_model)}</small>` : ""}</article>`).join("")}</div>${feedbackLink(lang,icon,esc)}</section>`;
  }
  function renderCompareDock() {
    let dock = q("#hp-compare-dock");
    if (!dock) {
      dock = document.createElement("div");
      dock.id = "hp-compare-dock";
      root.append(dock);
    }
    const hidden = ["admin", "edit", "stats", "reviews", "reviewEdit", "activity", "picks", "quality", "drafts", "settings", "seo", "versions", "compare"].includes(
      view,
    );
    dock.innerHTML =
      !hidden && compare.length
        ? `<span>${t("comparison")}: <b>${compare.length}/3</b></span><button type="button" class="hp-button hp-primary" data-view="compare">${t("compareNow")}</button><button type="button" class="hp-back" id="hp-clear-compare">${t("clearCompare")}</button>`
        : "";
    dock.className =
      !hidden && compare.length ? "hp-compare-dock hp-show" : "hp-compare-dock";
  }
  function renderReviewsAdmin() {
    q("#hp-content").innerHTML =
      `${adminNav("reviews")}<div class="hp-intro"><div><h1>${t("reviewsTitle")}</h1><span class="hp-muted">${t("reviewsSub")}</span></div><button type="button" class="hp-button hp-primary" id="hp-new-review">${icon("plus")}${t("addReview")}</button></div><div class="hp-admin-list">${reviews.length ? reviews.map((r) => `<div class="hp-admin-row hp-review-row"><div><b>${esc(r.customer_name)}</b><div class="hp-small hp-muted">${"★".repeat(r.rating)} · ${r.is_published ? t("published") : t("no")}${r.purchased_model ? ` · ${esc(r.purchased_model)}` : ""}</div></div><p>${esc((lang === "uk" ? r.text_uk : r.text_pl) || r.text_uk || r.text_pl)}</p><div class="hp-admin-actions"><button type="button" data-edit-review="${r.id}" aria-label="${t("edit")}">${icon("pencil")}</button><button type="button" data-delete-review="${r.id}" aria-label="${t("delete")}">${icon("trash-2")}</button></div></div>`).join("") : `<div class="hp-empty">${t("noAnalytics")}</div>`}</div>`;
    refreshIcons();
  }
  function renderReviewForm() {
    const r = reviews.find((x) => x.id === editReviewId) || {
      customer_name: "",
      purchased_model: "",
      text_uk: "",
      text_pl: "",
      rating: "",
      is_published: false,
      image_path: "",
    };
    reviewImage = reviewImage ?? r.image_path;
    q("#hp-content").innerHTML =
      `<button type="button" class="hp-back" data-view="reviews">${icon("arrow-left")}${t("reviewsTab")}</button><form class="hp-form" id="hp-review-form"><h2>${editReviewId ? t("edit") : t("addReview")}</h2><p class="hp-muted">${lang==='uk'?'Вкажи оцінку покупця. Перед публікацією отримай згоду та приховай на фото контакти, адреси й номери замовлень.':'Wpisz ocenę klienta. Przed publikacją uzyskaj zgodę i zakryj na zdjęciu dane kontaktowe, adresy i numery zamówień.'}</p><div class="hp-form-grid">${field("customer_name", t("customerName"), r.customer_name, "text", true)}${field("purchased_model", t("purchasedModel"), r.purchased_model || "", "text")}<label class="hp-field">${t("rating")}<select name="rating" required>${option("",lang==='uk'?'Оцінка від покупця':'Ocena od kupującego',r.rating)}${[5, 4, 3, 2, 1].map((v) => option(v, `${v} ★`, r.rating)).join("")}</select></label><label class="hp-field">${t("published")}<select name="is_published">${option("true", t("yes"), String(r.is_published))}${option("false", t("no"), String(r.is_published))}</select></label><label class="hp-field hp-wide">${t("reviewPhoto")}<input type="file" id="hp-review-upload" accept="image/jpeg,image/png,image/webp"><div id="hp-review-preview">${reviewImage ? `<img src="${esc(pictureUrl(reviewImage))}" alt="${t("reviewPhoto")}"><button type="button" id="hp-remove-review-photo">${t("remove")}</button>` : ""}</div></label><label class="hp-field">${t("reviewUk")}<textarea name="text_uk" maxlength="1200">${esc(r.text_uk)}</textarea></label><label class="hp-field">${t("reviewPl")}<textarea name="text_pl" maxlength="1200">${esc(r.text_pl)}</textarea></label></div><div class="hp-form-actions"><button type="button" class="hp-button" data-view="reviews">${t("cancel")}</button><button type="submit" class="hp-button hp-primary">${t("save")}</button></div></form>`;
    refreshIcons();
  }
  function photo(p, {priority=false, full=false}={}) {
    return `<div class="hp-photo">${p.images.length ? `<img src="${esc(pictureUrl(p.images[0], !full && !(view === "detail" && p.id === selected)))}" alt="${esc(p.name)}" decoding="async" ${priority||(view === "detail"&&p.id===selected) ? 'fetchpriority="high" loading="eager"' : 'loading="lazy"'}>` : `${icon(icons[p.cat])}<span class="hp-small">${t("photo")}</span>`}</div>`;
  }
  function option(v, label, chosen) {
    return `<option value="${esc(v)}" ${String(v) === String(chosen) ? "selected" : ""}>${esc(label)}</option>`;
  }
  function selectFilter(key, label, values) {
    return `<label class="hp-field">${label}<select data-filter="${key}">${option("", t("any"), filters[key] || "")}${values.map((v) => option(v, key==="deviceType"?deviceTypeLabel({cat,deviceType:v},lang):localizedValue(specLabel(key, v)), filters[key])).join("")}</select></label>`;
  }
  function catalogFilters(){
    const fields=filterKeys(cat);
    const renderField=([key,label])=>{
      const values=filterValues(eligible(),key);
      if(!values.length&&!filters[key])return "";
      return selectFilter(key,t(label),values);
    };
    if(cat>=0)return fields.map(renderField).join("");
    const advanced=fields.filter(([key])=>["generation","cpu","gpu"].includes(key));
    const common=fields.filter(field=>!advanced.includes(field));
    return common.map(renderField).join("")+`<details class="hm-extra-filter" ${advanced.some(([key])=>filters[key])?"open":""}>
      <summary>${lang==="uk"?"Процесор і графіка":"Procesor i grafika"}</summary>
      ${advanced.map(renderField).join("")}</details>`;
  }
  function eligible() {
    return products.filter(
      (p) => matchesAvailability(p) && matchesCatalogCategory(p,cat),
    );
  }
  function visible() {
    return eligible()
      .filter((p) => (!filters.saved||shop.saved.has(p.id)) && matchesProductSearch(p,search))
      .filter(
        (p) =>
          matchesAvailability(p,filters.availability) &&
          (!filters.min || effectivePrice(p) >= Number(filters.min)) &&
          (!filters.max || effectivePrice(p) <= Number(filters.max)) &&
          (!filters.purpose || csv(p.purposes).includes(filters.purpose)) &&
          ["brand", ...filterKeys(cat).map((x) => x[0])].every(
            (k) => !filters[k] || normalizedSpec(k, p[k]) === filters[k],
          ),
      )
      .sort((a,b)=>catalogSort(a,b,sort));
  }
  function priceBlock(p, detail = false) {
    const discount = discountPercent(p);
    const amount=detail?selectedConfig(p).total:effectivePrice(p);
    const regular=Number(p.price)+(detail?amount-effectivePrice(p):0);
    return `<div class="${detail ? "hp-detail-price" : "hp-price-stack"}">${discount ? `<span class="hp-old-price">${money(regular)} zł</span>` : ""}<span class="${detail ? "hp-sale-price" : "hp-money"}">${money(amount)} <small>zł</small></span></div>`;
  }
  function productCard(p) { return storefront.card(p); }
  function availabilityLabel(value) {
    return (lang==='uk'
      ? {'':'Усі статуси','in-stock':'У наявності','reserved':'Заброньовано','expected':'Очікується','out-of-stock':'Немає в наявності','sold':'Розпродано'}
      : {'':'Wszystkie statusy','in-stock':'Dostępny','reserved':'Zarezerwowany','expected':'Oczekuje na dostawę','out-of-stock':'Brak w magazynie','sold':'Wyprzedany'})[value]||value;
  }
  function availabilityFilter() {
    return `<label class="hp-field">${lang==='uk'?'Наявність':'Dostępność'}<select data-filter="availability">${['','in-stock','reserved','expected','out-of-stock','sold'].map(value=>option(value,availabilityLabel(value),filters.availability||'')).join('')}</select></label>`;
  }
  function cards() {
    const list = visible();
    const units=lang==="pl"
      ? {one:"produkt",few:"produkty",many:"produktów"}
      : {one:"товар",few:"товари",many:"товарів"};
    const unit=new Intl.PluralRules(lang).select(list.length);
    q("#hp-results").textContent = `${list.length} ${units[unit]||t("results")}`;
    q("#hp-filter-toggle").dataset.matches=list.length;
    mobile.updateDone();
    q("#hp-grid").innerHTML = list.length
      ? list.map(productCard).join("")
      : `<div class="hp-empty">${filters.saved&&!shop.saved.size?(lang==='uk'?'Додай товар сердечком, щоб повернутися до нього пізніше.':'Dodaj produkt sercem, aby wrócić do niego później.'):t("empty")}</div>`;
    const chips = q("#hm-active-filters");
    if (chips) chips.innerHTML = Object.entries(filters).filter(([,v])=>v).map(([key,value])=>`<button type="button" data-clear-filter="${esc(key)}">${key==='saved'?(lang==='uk'?'Обране':'Ulubione'):key==='availability'?esc(availabilityLabel(value)):key==='purpose'?t(purposeKey(value)):key==='min'?`${t('min')} ${money(value)} zł`:key==='max'?`${t('max')} ${money(value)} zł`:esc(specLabel(key,value))} ${icon('x')}</button>`).join('');
    refreshIcons();
  }
  function refreshIcons() {
    requestAnimationFrame(updateCategoryScroll);
    if (typeof lucide !== "undefined")
      lucide.createIcons({ attrs: { width: 17, height: 17 } });
  }
  function loadingMarkup(label = t("loading")) {
    return `<div class="hm-loading-state" role="status" aria-live="polite"><span class="hm-loading-mark" aria-hidden="true"><span>H</span></span><span class="hm-loading-brand">HUGO MEDIA</span><span class="hm-loading-copy">${esc(label)}</span><span class="hm-loading-track" aria-hidden="true"><span></span></span></div>`;
  }
  function render() {
    if (view !== "detail") productOptions = null;
    else if (productOptions?.id !== selected) productOptions = productDraft(selected);
    mobile.beforeRender();
    cleanupHomeSpotlight();
    cleanupHomeSpotlight = () => {};
    mobileOrderObserver?.disconnect();
    mobileOrderObserver = null;
    const detailOpen = view==='detail' && q('.hm-compact-detail')?.dataset.detailProduct===String(selected)
      ? [...root.querySelectorAll('details[id]')].map(el=>[el.id,el.open]) : [];
    document.documentElement.lang = lang;
    updateSeo({lang,view,cat,product:view==="detail"?products.find(p=>p.id===selected):undefined,products,loading,search,seo:extra.seo});
    renderConsent();
    root.classList.toggle("hp-storefront", ["home","catalog","detail","start","finder","shared","compare","cart"].includes(view));
    const holiday=extra.homepage?.holiday;
    root.classList.toggle("hm-festive-shop",root.classList.contains("hp-storefront") && (loading && !holiday ? root.classList.contains("hm-festive-shop") : holiday?.enabled===true && warsawDate()<=holiday.endsOn));
    root.classList.toggle("hp-start-mode", view === "start");
    root.classList.toggle("hp-detail-mode", view === "detail");
    let adminReturn = q("#hp-admin-return");
    if (!adminReturn) {
      adminReturn = document.createElement("div");
      adminReturn.id = "hp-admin-return";
      adminReturn.className = "hp-admin-return";
      q("#hp-categories").after(adminReturn);
    }
    adminReturn.hidden = !admin || ["admin", "edit", "stats", "reviews", "reviewEdit", "activity", "picks", "quality", "drafts", "settings", "seo", "versions", "start"].includes(view);
    adminReturn.innerHTML = adminReturn.hidden
      ? ""
      : `<button type="button" class="hp-button" data-view="admin">${t("backToAdmin")}</button>`;
    if (
      ["admin", "edit", "stats", "reviews", "reviewEdit", "activity", "picks", "quality", "drafts", "settings", "seo", "versions"].includes(view) &&
      !admin
    ) {
      renderCompareDock();
      renderLogin();
      return;
    }
    q("#hp-search").placeholder = t("search");
    q("#hp-search").ariaLabel = t("search");
    q("#hp-order-label").textContent = t("selection");
    q("#hp-count").textContent = cart.length;
    q(".hp-mobile-telegram span").textContent = t("channel");
    q("#hp-footer-label").textContent = t("tagline");
    const footerChannel = q('footer [data-track-target="telegram_channel"]');
    if (footerChannel) footerChannel.textContent = t("destChannel") + " ↗";
    all("[data-lang]").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.lang === lang),
    );
    q("#hp-categories").innerHTML = [
      { id: -1, label: t("all"), icon: "layout-grid" },
      ...catalogNavIds.map(id => ({ id, label: labels[lang][id], icon: id===APPLE_CATEGORY?"apple":icons[id] })).filter(c=>products.some(p=>matchesCatalogCategory(p,c.id)&&matchesAvailability(p))),
    ]
      .map(
        (c) =>
          `<a href="${catalogPath(lang,c.id)}" class="hp-category${c.id===APPLE_CATEGORY?" hm-category-apple":""}" data-cat="${c.id}" aria-current="${cat === c.id ? "page" : "false"}">${icon(c.icon)}${c.label}</a>`,
      )
      .join("");
    const content = q("#hp-content");
    if (loading && content.dataset.ssr && ["home","catalog","detail","start"].includes(view)) return;
    if (loading && view === "detail") {content.innerHTML=loadingMarkup();return;}
    delete content.dataset.ssr;
    q('#hm-snapshot')?.remove();
    if(db.snapshotDate && !admin && adminRoute===null){
      const note=document.createElement('p');
      note.id='hm-snapshot';note.className='hp-muted';note.setAttribute('role','status');
      const date=new Date(db.snapshotDate).toLocaleDateString(lang==='pl'?'pl-PL':'uk-UA');
      note.textContent=lang==='pl'?'Kopia katalogu z '+date+'. Potwierdź cenę i dostępność w Telegramie.':'Резервна копія каталогу від '+date+'. Уточніть ціну й наявність у Telegram.';
      content.before(note);
    }
    if (
      (["catalog","home","finder","shared"].includes(view)) &&
      (loading || !db.ready || loadError)
    ) {
      if (loading) {
        content.innerHTML = loadingMarkup();
      } else {
        content.innerHTML = `<div class="hp-empty"><p>${t(!db.ready ? "unconfigured" : "loadError")}</p>${loadError ? `<button class="hp-button" id="hp-retry">${t("retry")}</button>` : ""}</div>`;
      }
      return;
    }
    if (view === "start") content.innerHTML = storefront.start();
    if (view === "home") {
      const todayList = publishedPicks().map(id=>products.find(p=>p.id===id && p.status===0 && stockQty(p)>0)).filter(Boolean).slice(0,2);
      content.innerHTML = storefront.home(products, todayList, extra.seo?.pages?.home?.[lang] || {});
    }
    if (view === "catalog") {
      const vals = (k) => filterValues(eligible(), k);
      const seoKey = cat < 0 ? "catalog" : `category:${categories[cat]}`;
      const seoPage = catalogSeoPage(extra.seo,seoKey,lang);
      const seoCopy = visibleSeoContent(seoPage, cat < 0 ? t("all") : labels[lang][cat], esc);
      const title=filters.saved?(lang==='uk'?'Обране':'Ulubione'):esc(seoCopy.title);
      const catalogTitle=cat<0&&!filters.saved?title.replace(/^(Каталог|Katalog)( .+)$/u,'$1<span class="hm-catalog-context">$2</span>'):title;
      const aboutLabel=lang==='uk'?'Про каталог, стан і доставку':'O katalogu, stanie i dostawie';
      content.innerHTML = `<div class="hp-intro hm-catalog-hero"><div><div class="hp-kicker">HUGO CATALOG</div><h1>${catalogTitle}</h1><span class="hp-muted">${t("subtitle")}</span>${seoCopy.intro ? `<details class="hm-catalog-about"><summary aria-label="${aboutLabel}"><span class="hm-about-symbol" aria-hidden="true">i</span><span class="hm-about-label">${aboutLabel}</span></summary><div class="hp-seo-copy">${seoCopy.intro}</div></details>` : ""}</div>${storefront.finderButton()}</div><button type="button" class="hp-button hp-mobile-filter" id="hp-filter-toggle" aria-expanded="false">${icon("sliders-horizontal")}${t("filters")}</button><button type="button" class="hp-filter-backdrop" id="hp-filter-backdrop" aria-label="${t("closeFilters")}"></button><div class="hp-shop"><aside class="hp-filters"><button type="button" class="hp-filter-close" id="hp-filter-close">${icon("x")}${t("closeFilters")}</button><h3>${t("filters")}</h3><label class="hp-field">${t("price")}<div class="hp-prices"><input type="number" min="0" data-filter="min" aria-label="${t("min")}" placeholder="${t("min")}" value="${esc(filters.min || "")}"><input type="number" min="0" data-filter="max" aria-label="${t("max")}" placeholder="${t("max")}" value="${esc(filters.max || "")}"></div></label>${availabilityFilter()}${selectFilter("brand", t("brand"), vals("brand").filter(displayBrand))}${cat===0||cat<0?`<label class="hp-field">${t("purpose")}<select data-filter="purpose">${option("", t("any"), filters.purpose || "")}${PURPOSES.map((code) => option(code, t(purposeKey(code)), filters.purpose)).join("")}</select></label>`:""}${catalogFilters()}<button type="button" class="hp-back" id="hp-reset">${t("reset")}</button></aside><section><div class="hp-toprow"><span id="hp-results" class="hp-muted hp-small" aria-live="polite"></span><select class="hp-sort" id="hp-sort" aria-label="${t("newest")}">${["newest", "cheap", "expensive"].map((s) => option(s, t(s), sort)).join("")}</select></div><div id="hm-active-filters" class="hm-active-filters"></div><div class="hp-grid" id="hp-grid"></div></section></div>`;
      cards();
    }
    if (view === "detail") {
      const p = products.find((p) => p.id === selected);
      if (!p) {
        view = "catalog";
        render();
        return;
      }
      const specs = [
          ...deviceSpecRows(p,lang,(key,value)=>localizedValue(specLabel(key,value))),
          ...(extraStorageLabel(p) ? [[t("extraStorage"), extraStorageLabel(p)]] : []),

        ].filter((x) => x[1]),
        qty = stockQty(p),
        purposeCodes = csv(p.purposes),
        benefitCodes = csv(p.benefits).filter(code=>!['tested','battery'].includes(code)&&!(code==='gradeA'&&Object.entries(p).some(([k,v])=>k.startsWith('test')&&v==='issue'))),
        description = plainDescription(p[lang === "uk" ? "descUk" : "descPl"]),
        similar = products
          .filter(
            (x) =>
              x.id !== p.id &&
              x.cat === p.cat && resolveDeviceType(x)===resolveDeviceType(p) &&
              x.status === 0 &&
              stockQty(x) > 0,
          )
          .sort((a, b) => Math.abs(effectivePrice(a) - effectivePrice(p)) - Math.abs(effectivePrice(b) - effectivePrice(p)))
          .slice(0, 3);
      const batteryText=localizedValue(p.battery||'');
      const batteryMatch=batteryText.match(/^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*%$/);
      const batteryLevel=batteryMatch&&Number(batteryMatch[1])<=100&&(!batteryMatch[2]||Number(batteryMatch[2])<=100)?Number(batteryMatch[1]):null;
      const batteryMeter=batteryLevel!==null?`<span class="hm-battery-meter" aria-hidden="true"><i style="width:${batteryLevel}%"></i></span>`:'';
      const productDescription = description ? `<section class="hm-product-description" id="hm-description"><h2>${lang==='uk'?'Опис':'Opis'}</h2><p class="hp-description">${esc(description)}</p></section>` : '';

      const availabilityLabel=lang==='uk'?'Повідомити про наявність':'Powiadom o dostępności';
      const productPageUrl=location.origin+productPath(p,lang);
      const stockNotificationLink=p.status===5?telegramLink(availabilityRequestText(p,lang,productPageUrl)):'';
      const primaryAvailabilityAction=p.status===5
        ? '<a class="hp-button hp-primary" href="'+esc(stockNotificationLink)+'" target="_blank" rel="noopener noreferrer" data-track-target="telegram_stock_request" data-track-placement="product">'+icon("send")+availabilityLabel+'</a>'
        : '<button type="button" class="hp-button hp-primary" data-order-one="'+p.id+'" '+(p.status!==0||qty<1?'disabled':'')+'>'+(p.status===2||p.status===4||p.status===5?'':icon("send"))+(p.status===1||p.status===2||p.status===5?t("statuses")[p.status]:p.status===4||qty<1?t("outOfStock"):lang==="uk"?"Замовити в Telegram":"Zamów w Telegramie")+'</button>';
      const mobileOrderLabel=p.status===1||p.status===2||p.status===5?t("statuses")[p.status]:p.status===4||qty<1?t("outOfStock"):lang==="uk"?"Замовити в Telegram":"Zamów w Telegramie";
      const mobilePrimaryAction=p.status===5
        ? '<a class="hp-button hp-primary" href="'+esc(stockNotificationLink)+'" target="_blank" rel="noopener noreferrer" data-track-target="telegram_stock_request" data-track-placement="product_mobile">'+availabilityLabel+'</a>'
        : '<button type="button" class="hp-button hp-primary" data-order-one="'+p.id+'" '+(p.status!==0||qty<1?'disabled':'')+'>'+(p.status===0&&qty>0?icon("send"):'')+mobileOrderLabel+'</button>';
      const configuratorMarkup=configPanel(p,productOptions.bundles,productOptions.upgrades,lang,esc,money);
      const configurationDetails=configuratorMarkup?`<details class="hm-configuration-details" id="hm-configuration-details" open><summary>${lang==='uk'?'Налаштувати комплектацію':'Dostosuj konfigurację'}${icon("chevron-down")}</summary><section id="hm-product-checkout" class="hm-product-checkout hp-buy-panel" tabindex="-1">${configuratorMarkup}</section></details>`:"";
      const descriptionBlock = productDescription
        ? `<div class="hm-product-information hm-overview-description">${productDescription}</div>`
        : "";
      const shortcuts=descriptionBlock||configurationDetails?`<nav class="hm-jump" aria-label="${lang==='uk'?'Розділи товару':'Sekcje produktu'}">
        <button type="button" data-jump-section aria-controls="hm-full-specs">${lang==='uk'?'Характеристики':'Parametry'}</button>
        ${descriptionBlock?`<button type="button" data-jump-section aria-controls="hm-description">${lang==='uk'?'Опис':'Opis'}</button>`:''}
        ${configurationDetails?`<button type="button" data-jump-config aria-controls="hm-configuration-details">${lang==='uk'?'Комплект':'Konfiguracja'}</button>`:''}
      </nav>`:'';
      const updateChoice=needsCartUpdate(p);
      const choiceLabel=updateChoice?(lang==='uk'?'Оновити вибір':'Aktualizuj wybór'):cart.includes(p.id)?t("added"):t("add");
      const info=buyingInfo(p,{products,lang,esc,money,specs:specs.slice(1),listed:benefitCodes.map(code=>t(benefitKey(code))),warranty:localizedValue(p.warranty||''),base:!selectedConfig(p).lines.length});
      const otherBenefits=benefitCodes.filter(code=>!info.facts.includes(t(benefitKey(code))));
      const orderSummary=`<section class="hm-order-summary">${configurationDetails}${priceBlock(p, true)}${info.savings}<div class="hp-detail-actions hp-detail-primary-actions">${primaryAvailabilityAction}</div><div id="hm-order-terms"></div>${selectedConfig(p).total!==effectivePrice(p)?`<p class="hp-muted hp-small">${lang==='uk'?'Ціна враховує вибрані опції.':'Cena uwzględnia wybrane opcje.'}</p>`:""}<div class="hm-checkout-actions"><div class="hp-detail-secondary-actions"><button type="button" class="hp-button hp-choice-button" data-add="${p.id}" ${p.status !== 0 || qty < 1 ? "disabled" : ""}>${icon(updateChoice?"refresh-cw":cart.includes(p.id)?"check":"shopping-bag")}${choiceLabel}</button><button type="button" class="hp-button" data-compare="${p.id}">${icon(compare.includes(p.id) ? "check" : "columns-2")}${t("compare")}</button><button type="button" class="hp-button" id="hp-share" aria-label="${t("share")}">${icon("share-2")}</button></div><p class="hp-muted hp-small">${lang==='uk'?'Комплектація й сума потраплять у повідомлення Telegram.':'Konfiguracja i suma trafią do wiadomości w Telegramie.'}</p></div></section>`;
      const purchaseBlock=orderSummary+watchControls(p,lang,icon,readLocal);
      content.innerHTML = `<div class="hp-detail-page"><button type="button" class="hp-back hp-detail-back" data-view="catalog">${icon("arrow-left")}${t("back")}</button>
<section class="hp-detail-hero hm-compact-detail" data-detail-product="${p.id}"><header class="hm-detail-heading"><div class="hp-kicker">${displayBrand(p.brand)?esc(displayBrand(p.brand))+' · ':''}HUGO MEDIA</div><h1>${esc(productTitle(p))}</h1><p class="hp-detail-config">${esc(storefront.specSummary(p))}</p>${shortcuts}</header>
<div class="hm-detail-media"><div class="hp-gallery-panel"><div class="hp-gallery-head">${shop.heart(p,lang)}${p.images.length?'<span>'+icon('camera')+esc(photoCaption(p,lang))+'</span>':''}<span>HMG-${p.id.toString().padStart(3, "0")}</span></div>${photo(p,{full:true})}${p.images.length?`<button type="button" class="hp-button hm-gallery-expand" data-gallery-open>${icon("maximize-2")}${lang==="uk"?"Збільшити":"Powiększ"}${p.images.length>1?`<span class="hm-photo-count" aria-live="polite">1 / ${p.images.length}</span>`:''}</button>`:""}${p.images.length > 1 ? `<div class="hp-toprow hp-thumbs">${p.images.map((src, i) => `<button type="button" class="hp-button" data-image="${i}" aria-pressed="${i===0}" aria-label="${lang==="uk"?"Фото":"Zdjęcie"} ${i+1}"><img src="${esc(pictureUrl(src,true))}" loading="lazy" decoding="async" alt="${i + 1}"></button>`).join("")}</div>` : ""}</div>
<section id="hm-full-specs" class="hp-detail-info-card hm-spec-details" aria-labelledby="hm-specs-title"><h2 id="hm-specs-title">${t('specTitle')}</h2><div class="hp-detailspec">${specs.map(([k,v])=>`<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div></section></div>
<div class="hm-product-overview">
<div class="hm-detail-summary"><div class="hp-detail-badges"><span class="hp-demo-status ${p.status === 2 || p.status === 4 || p.status === 5 ? "hp-badge-out" : ""}">${t("statuses")[p.status]}</span>${p.newArrival === "true" ? `<span class="hp-badge-new">${t("newArrival")}</span>` : ""}${p.bestseller === "true" ? `<span class="hp-badge-best">${t("bestseller")}</span>` : ""}${discountPercent(p) ? `<span class="hp-badge-sale">${discountBadge(p)}</span>` : ""}</div><div class="hp-stock ${p.status === 2 || p.status === 4 || p.status === 5 ? "hp-stock-unavailable" : qty === 1 ? "hp-stock-low" : ""}">${p.status === 1 || p.status === 2 || p.status === 5 ? t("statuses")[p.status] : p.status === 4 || qty < 1 ? t("outOfStock") : qty === 1 ? t("onlyOne") : `${qty} ${t("unitsLeft")}`}</div><div class="hm-buy-facts">${p.condition ? `<span><small>${t("conditionShort")}</small><b>${esc(localizedValue(p.condition))}</b></span>` : ""}${p.warranty ? `<span class="hm-warranty-fact"><button type="button" data-jump-warranty aria-controls="hm-trust-warranty"><small>${warrantyKind(p.warranty)==='maker'?(lang==='uk'?'Гарантія виробника':'Gwarancja producenta'):t("warrantyShort")}</small><b>${esc(localizedValue(p.warranty))}${icon('chevron-right')}</b></button></span>` : ""}${p.battery&&(batteryLevel!==null||p.cat===0)&&!/^(?:уточнюється|do ustalenia|unknown|не вказано|nie podano)$/i.test(localizedValue(p.battery))?`<span><small>${t("battery")}</small><b>${esc(localizedValue(p.battery))}</b>${batteryMeter}</span>`:""}${p.charger?`<span><small>${t("charger")}</small><b>${esc(chargerLabel(p.charger))}</b></span>`:""}</div>${deviceEvidence(p,lang,icon,esc)}${productMediaAction(p.telegramPost,lang,icon,esc)}</div>
${configurationDetails ? "" : `<div class="hm-direct-order">${purchaseBlock}</div>`}
<div class="hm-detail-body">
${descriptionBlock}
<div class="hm-detail-more">
${configurationDetails ? purchaseBlock : ""}
<div id="hm-purchase-guide"></div>${info.reasons}${info.alternative}${purposeCodes.length ? `<div class="hp-purpose-tags">${purposeCodes.map((code) => `<span>${t(purposeKey(code))}</span>`).join("")}</div>` : ""}${otherBenefits.length ? `<div class="hp-benefit-list">${otherBenefits.map(code=>`<span>${icon('check-circle-2')}${t(benefitKey(code))}</span>`).join('')}</div>`:''}</div>
</div>
</div>
</section>${reviewsBlock(3)}${similar.length ? `<section class="hp-home-section hp-similar-section"><div class="hp-section-title"><h2>${t("similar")}</h2></div><div class="hp-grid">${similar.map(productCard).join("")}</div></section>` : ""}</div>`;
      const related = content.querySelector(".hp-similar-section");
      if (related) {
        const candidates = products.filter((item) => item.id !== p.id && item.cat === p.cat && resolveDeviceType(item)===resolveDeviceType(p) && item.status === 0 && stockQty(item) > 0);
        const chosen = [], used = new Set();
        const pick = (label, items) => {
          const item = items.find((candidate) => !used.has(candidate.id));
          if (item) { chosen.push({ label, item }); used.add(item.id); }
        };
        pick(t("lowerPrice"), [...candidates].filter((item) => effectivePrice(item) < effectivePrice(p)).sort((a, b) => effectivePrice(b) - effectivePrice(a)));
        const baseline = cpuLevel(p);
        pick(t("strongerOption"), [...candidates].filter((item) => {
          const option = cpuLevel(item);
          return effectivePrice(item)<=effectivePrice(p)*1.25 && baseline && option && option.family === baseline.family && option.rank > baseline.rank && Number(item.ram) >= Number(p.ram);
        }).sort((a, b) => effectivePrice(a) - effectivePrice(b)));
        const byFit = item => {
          const keys=['cpu','ram','ssd','screen','os','brand'];
          const common=keys.filter(key=>p[key]&&normalizedSpec(key,p[key])===normalizedSpec(key,item[key])).length;
          return common-Math.abs(effectivePrice(item)-effectivePrice(p))/Math.max(1,effectivePrice(p));
        };
        const alternatives=[...candidates].sort((a,b)=>byFit(b)-byFit(a));
        const altLabel=lang==='uk'?'Альтернатива':'Alternatywa';
        for(const item of alternatives){
          if(chosen.length>=3)break;
          pick(altLabel,[item]);
        }
        if (chosen.length) related.innerHTML = `<div class="hp-section-title"><h2>${t("similar")}</h2></div><div class="hp-grid">${chosen.map(({ label, item }) => `<div class="hp-recommendation"><span>${esc(label)}</span>${productCard(item)}</div>`).join("")}</div>`;
      }
      const configured=selectedConfig(p);
      const configCaption=configured.lines.filter(l=>/^(RAM|SSD) →/.test(l.label)).map(l=>l.label).join(' · ');
      content.insertAdjacentHTML("beforeend", `<div class="hp-mobile-order-bar hm-floating-purchase"><div class="hm-floating-product">${p.images[0]?`<img src="${esc(pictureUrl(p.images[0], true))}" alt="" loading="lazy">`:''}<div><small>${esc(productTitle(p))}</small><small class="hm-floating-config">${esc(configCaption||storefront.specSummary(p))}</small></div></div><strong>${money(configured.total)} zł</strong>${mobilePrimaryAction}</div>`);
      const gallery=q('.hp-gallery-panel');
      if(gallery&&p.images.length){
        let index=0, startPoint=null, ignoreTapUntil=0;
        const showImage=n=>{
          index=(n+p.images.length)%p.images.length;
          const img=gallery.querySelector('.hp-photo img');
          if(img)img.src=pictureUrl(p.images[index]);
          const count=gallery.querySelector('.hm-photo-count');
          if(count)count.textContent=(index+1)+' / '+p.images.length;
          gallery.querySelectorAll('[data-image]').forEach((el,i)=>{
            el.setAttribute('aria-pressed',String(i===index));
            if(i!==index)return;
            const strip=el.parentElement;
            const outer=strip.getBoundingClientRect(),inner=el.getBoundingClientRect();
            if(inner.left<outer.left)strip.scrollLeft+=inner.left-outer.left;
            else if(inner.right>outer.right)strip.scrollLeft+=inner.right-outer.right;
          });
        };
        gallery.addEventListener('click',event=>{const thumb=event.target.closest('[data-image]');if(thumb)showImage(Number(thumb.dataset.image));if(!event.target.closest('[data-gallery-open],.hp-photo img')||(event.target.closest('.hp-photo')&&performance.now()<ignoreTapUntil))return;const dialog=document.createElement('dialog');dialog.className='hm-gallery-dialog';const label=lang==='uk'?'Закрити':'Zamknij';dialog.setAttribute('aria-label',productTitle(p));dialog.innerHTML=`<button type="button" class="hm-gallery-close" aria-label="${label}">×</button><button type="button" class="hm-gallery-prev" aria-label="${lang==='uk'?'Попереднє фото':'Poprzednie zdjęcie'}">‹</button><img alt="${esc(productTitle(p))}"><button type="button" class="hm-gallery-next" aria-label="${lang==='uk'?'Наступне фото':'Następne zdjęcie'}">›</button><output></output>`;const zoom=zoomPhoto(dialog);const update=()=>{zoom.reset();dialog.querySelector('img').src=pictureUrl(p.images[index]);dialog.querySelector('output').textContent=(index+1)+' / '+p.images.length;};const move=n=>{showImage(index+n);update();};dialog.querySelector('.hm-gallery-close').onclick=()=>dialog.close();dialog.querySelector('.hm-gallery-prev').onclick=()=>move(-1);dialog.querySelector('.hm-gallery-next').onclick=()=>move(1);if(p.images.length===1){dialog.querySelector('.hm-gallery-prev').hidden=true;dialog.querySelector('.hm-gallery-next').hidden=true;}dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);});let touch;
        dialog.addEventListener('touchstart',e=>{touch=e.touches.length===1&&!zoom.zoomed()?e.touches[0]:null},{passive:true});
        dialog.addEventListener('touchcancel',()=>{touch=null},{passive:true});
        dialog.addEventListener('touchend',e=>{
          if(!touch)return;
          const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
          touch=null;
          if(Math.abs(dx)>55 && Math.abs(dx)>Math.abs(dy)*1.5 && (window.visualViewport?.scale||1)<=1)move(dx<0?1:-1);
        },{passive:true});
        dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);update();dialog.showModal();});
        const imageArea=gallery.querySelector('.hp-photo');
        imageArea?.addEventListener('touchstart',e=>{startPoint=e.touches.length===1?e.touches[0]:null;},{passive:true});
        imageArea?.addEventListener('touchcancel',()=>{startPoint=null},{passive:true});
        imageArea?.addEventListener('touchend',e=>{
          if(!startPoint||p.images.length<2)return;
          const dx=e.changedTouches[0].clientX-startPoint.clientX,dy=e.changedTouches[0].clientY-startPoint.clientY;
          startPoint=null;
          if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5&&(window.visualViewport?.scale||1)<=1){
            ignoreTapUntil=performance.now()+300;
            showImage(index+(dx<0?1:-1));
          }
        },{passive:true});
      }
      const mobileOrderBar = q(".hp-mobile-order-bar");
      const primaryOrderButton = q(".hm-order-summary .hp-detail-primary-actions .hp-primary");
      if (mobileOrderBar && primaryOrderButton && typeof IntersectionObserver === "function") {
        mobileOrderObserver = new IntersectionObserver(([entry]) => {
          mobileOrderBar.hidden = entry.isIntersecting && entry.intersectionRatio >= 0.95;
        }, { threshold: 0.95, rootMargin: "0px 0px -88px 0px" });
        mobileOrderObserver.observe(primaryOrderButton);
      }
    }
    if (view === "compare") {
      const items = comparisonSelection(products,compare);
      const categoryKeys = items.length ? [['deviceType','deviceType'],...items.flatMap(item=>deviceProfile(item).fields.map(key=>[key,key]))] : [];
      const definitions = [
        ["price",t("price")],
        ...categoryKeys.map(([key,label])=>[key,key==="deviceType"?t(label):deviceFieldLabel(key,lang)]),
        ["condition",t("condition")],["warranty",t("warranty")]
      ].filter(([key],index,list)=>list.findIndex(row=>row[0]===key)===index);
      const rows = comparisonRows(items,definitions,compareDifferences);
      content.innerHTML = `<button type="button" class="hp-back" data-view="catalog">${icon("arrow-left")}${t("back")}</button><div class="hp-intro"><h1>${t("comparison")}</h1></div>${items.length > 1 ? `<label class="hp-compare-toggle"><input id="hp-compare-differences" type="checkbox" ${compareDifferences?"checked":""}>${lang==="uk"?"Лише відмінності":"Tylko różnice"}</label><div class="hp-compare-wrap"><table class="hp-compare-table"><thead><tr><th></th>${items.map((p) => `<th><div class="hm-compare-product"><a href="${productPath(p,lang)}" data-detail="${p.id}">${p.images?.length?`<img src="${esc(pictureUrl(p.images[0], true))}" alt="${esc(productTitle(p))}" loading="lazy" decoding="async">`:''}${esc(productTitle(p))}</a><button type="button" class="hp-button hp-primary" data-order-one="${p.id}" ${p.status!==0||stockQty(p)<1?'disabled':''}>${p.status===0&&stockQty(p)>0?(lang==='uk'?'Замовити в Telegram':'Zamów w Telegramie'):t("statuses")[p.status]||t("outOfStock")}</button><button type="button" data-compare="${p.id}" aria-label="${t("remove")}">${icon("x")}</button></div></th>`).join("")}</tr></thead><tbody>${rows.length?rows.map(([key, label]) => `<tr><th>${label}</th>${items.map((p) => `<td>${key === "price" ? `${money(effectivePrice(p))} zł` : esc(key==="deviceType"?deviceTypeLabel(p,lang):localizedValue(specLabel(key,p[key])) || "—")}</td>`).join("")}</tr>`).join(""):`<tr><td colspan="${items.length+1}">${lang==="uk"?"Ці характеристики збігаються.":"Te parametry są takie same."}</td></tr>`}</tbody></table></div>` : `<div class="hp-empty"><p>${lang==="uk"?"Додай щонайменше два товари однієї категорії.":"Dodaj co najmniej dwa produkty z tej samej kategorii."}</p><button class="hp-button hp-primary" data-view="catalog">${t("continue")}</button></div>`}`;
    }
    if (view === "cart") {
      const items = products.filter((p) => cart.includes(p.id));
      const total = items.reduce(
        (s, p) => s + effectivePrice(p) + bundleExtra(p.id),
        0,
      );
      const message = orderText(items, lang, location.origin, savedOptions.bundles, savedOptions.upgrades);
      content.innerHTML = `<button type="button" class="hp-back" data-view="catalog">${icon("arrow-left")}${t("back")}</button><div class="hp-intro"><div><h1>${t("cartTitle")}</h1><span class="hp-muted">${t("cartSub")}</span></div></div>${
        items.length
          ? `<div class="hp-cart-layout"><div>${items
              .map(
                (p) =>
                  `<div class="hp-cart-item">${photo(p)}<div class="hp-cart-text"><b>${esc(p.name)}</b>${conditionNotice(p,lang)?`<button type="button" class="hm-condition-note" data-detail="${p.id}">${esc(conditionNotice(p,lang))} ↗︎</button>`:''}<div class="hp-muted hp-small">HMG-${String(p.id).padStart(3, "0")}</div><strong>${money(effectivePrice(p) + bundleExtra(p.id))} zł${discountPercent(p) ? ` · ${discountBadge(p)}` : ""}</strong>${
                    `<small>${selectedConfig(p).lines.map(l=>esc(l.label)+(l.pending?'':` +${money(l.price)} zł`)).join(' · ')}</small><button type="button" class="hp-button" data-detail="${p.id}">${lang==='uk'?'Змінити комплектацію':'Zmień konfigurację'}</button>`
                  }</div><button type="button" data-remove="${p.id}" aria-label="${t("remove")}: ${esc(p.name)}">${icon("x")}</button></div>`,
              )
              .join(
                "",
              )}</div><div class="hp-summary"><div class="hp-toprow"><span>${t("total")}</span><span class="hp-money">${money(total)} zł</span></div><p class="hp-small hp-muted">${t("cartNote")}</p><button type="button" class="hp-button hp-primary" id="hp-send">${icon("send")}${t("request")}</button><textarea readonly id="hp-message" aria-label="${t("request")}">${esc(message)}</textarea><button type="button" class="hp-button" id="hp-copy">${icon("copy")}${t("copy")}</button><div class="hp-toast" id="hp-toast" aria-live="polite"></div><div class="hp-note">${t("demoCart")}</div></div></div>`
          : `<div class="hp-empty"><p>${t("cartEmpty")}</p><button type="button" class="hp-button hp-primary" data-view="catalog">${t("continue")}</button></div>`
      }`;
    }
    if (view === "admin") {
      content.innerHTML = `${adminNav("admin")}${passwordSetup ? `<form id="hp-password-setup" class="hp-form hp-login"><h2>${t(passwordSetup ? "setPassword" : "changePassword")}</h2><label class="hp-field">${t("newPassword")}<input name="password" type="password" required autocomplete="new-password" minlength="8"></label><p class="hp-muted hp-small">${t("passwordHint")}</p><p id="hp-password-error" role="alert"></p><button type="submit" class="hp-button hp-primary">${t("savePassword")}</button></form>` : ""}${adminCatalog.render()}<div class="hp-note">${t("adminNote")}</div><button type="button" class="hp-button" id="hp-signout">${t("signout")}</button>`;
    }
    if (view === "picks") renderDailyPicksAdmin();
    if (view === "reviews") renderReviewsAdmin();
    if (view === "reviewEdit") renderReviewForm();
    if (view === "stats") renderAnalytics();
    if (view === "activity") {
      if (owner) renderAudit();
      else { view = "admin"; history.replaceState(null, "", "?admin"); render(); return; }
    }
    if (view === "edit") renderForm();
    cleanupHomeSpotlight = mountHomeSpotlight(q('[data-home-spotlight]'));
    extra.afterRender();
    showDrops({root,read:readLocal,view,admin,lang,products,esc,money,snapshot:db.snapshotDate,saved:view==='catalog'&&filters.saved});
    markImages();
    const finderLabel=q('.hm-catalog-hero .hp-finder-label');
    if(finderLabel){
      finderLabel.dataset.short=lang==='uk'?'Підбір':'Dobierz';
      finderLabel.closest('button').setAttribute('aria-label',finderLabel.querySelector('strong').textContent);
    }
    const searching=section()==='search';
    root.classList.toggle('hm-searching',searching);
    if(mobile.narrow.matches)q('.hp-header').classList.toggle('hm-expanded',searching);
    if(mobile.narrow.matches && view==='detail' && history.state?.fromShop){
      const back=q('.hp-detail-back');
      if(back)back.innerHTML=icon('arrow-left')+(lang==='uk'?'Назад':'Wróć');
    }
    if(searching){
      const title=q('.hm-catalog-hero h1');
      if(title)title.textContent=lang==='uk'?'Пошук':'Szukaj';
    }
    const manifest=document.querySelector('link[rel="manifest"]');
    const startManifest=lang==='pl'?'/shop-pl.webmanifest':'/shop-uk.webmanifest';
    if(manifest && manifest.getAttribute('href')!==startManifest)manifest.href=startManifest;
    shop.update(lang,view,compare.length,filters.saved,section(),cart.length);
    if (admin && view === "admin") adminCatalog.afterRender();
    for(const [id,open] of detailOpen){const el=document.getElementById(id);if(el)el.open=open;}
    refreshIcons();
    renderCompareDock();
    mobile.afterRender();
  }
  function field(key, label, value = "", type = "text", required = false) {
    return `<label class="hp-field">${label}<input name="${key}" value="${esc(value)}" type="${type}" ${required ? "required" : ""} ${type === "number" ? 'min="0" step="any"' : ""}></label>`;
  }
  function choiceField(
    key,
    label,
    values,
    value = "",
    required = false,
    id = "",
  ) {
    const choices = [...values];
    if (value && !choices.includes(String(value)))
      choices.unshift(String(value));
    return `<label class="hp-field">${label}<select name="${key}" ${id ? `id="${id}"` : ""} ${required ? "required" : ""}>${required && !value ? '<option value="" selected disabled>—</option>' : ""}${choices.map((v) => option(v, v, value)).join("")}</select></label>`;
  }
  function updateDiscountPreview(form = q("#hp-form")) {
    const priceInput = form?.querySelector('[name="price"]');
    const discountInput = form?.querySelector('[name="discount"]');
    const saleInput = form?.querySelector('[name="salePrice"]');
    const preview = form?.querySelector("[data-discount-preview]");
    if (!priceInput || !discountInput || !preview) return;
    const price = Number(priceInput.value);
    let discount = discountInput.value === "" ? 0 : Number(discountInput.value);
    if (!Number.isFinite(discount) || !Number.isInteger(discount) || discount < 0 || discount > MAX_DISCOUNT_PERCENT) {
      preview.textContent = t("discountRangeHint");
      return;
    }
    if (priceInput.value === "" || !Number.isFinite(price) || price < 0) {
      preview.textContent = t("discountPriceHint");
      return;
    }
    const product = { price, discount: String(discount), salePrice: saleInput?.value || "" };
    if (product.salePrice && fixedSalePrice(product) === null) { preview.textContent = t("salePriceInvalid"); return; }
    if (product.salePrice) { discount = discountPercent(product); discountInput.value = String(discount); }
    const salePrice = effectivePrice(product);
    const saving = Math.round((price - salePrice) * 100) / 100;
    preview.textContent = t("discountResult") + ": " + money(salePrice) + " zł" + (discount ? " · " + t("discountSaving") + ": " + money(saving) + " zł" : "") + (discount && !product.salePrice ? " · " + t("discountRounding") : "");
  }
  let editorDeviceCategory = 0, editorDeviceType = 'laptop', deviceFieldCache = {};
  function renderForm() {
    deviceFieldCache = {};
    const p = products.find((p) => p.id === editId) || {
      name: "",
      price: "",
      brand: "",
      cat: cat < 0 || cat === APPLE_CATEGORY ? 0 : cat,
      status: 3,
      newArrival: "",
      bestseller: "",
      discount: "0",
      telegramPost: "",
      quantity: "1",
      purposes: "",
      benefits: "",
      bundles: "",
    };
    const shareButtons = editId
      ? `<section class="hp-form-section"><h3 class="hp-section-heading">${t("shareFor")}</h3><div class="hp-social-buttons">${["facebook", "tiktok", "instagram", "telegram"].map((source) => `<button type="button" class="hp-button" data-social="${source}" data-product="${p.id}">${t("share" + source[0].toUpperCase() + source.slice(1))}</button>`).join("")}</div></section>`
      : "";
    q("#hp-content").innerHTML =
      `<button type="button" class="hp-back" data-view="admin">${icon("arrow-left")}${t("admin")}</button><div class="hp-edit-heading"><h2>${editId ? t("edit") : t("newProduct")}</h2><span class="hp-muted hp-small">${t("manageSub")}</span></div><form class="hp-form" id="hp-form">${["promoStartAt","promoEndAt","promoHome","promoTitleUk","promoTitlePl","promoBundle"].map(key=>`<input type="hidden" name="${key}" value="${esc(p[key]||"")}">`).join("")}<section class="hp-form-section"><h3 class="hp-section-heading">${t("basicInfo")}</h3><div class="hp-form-grid"><label class="hp-field">${t("category")}<select name="cat" id="hp-form-cat">${t(
        "categories",
      )
        .map((c, i) => option(i, c, p.cat))
        .join(
          "",
        )}</select></label><div id="hp-device-type-field"></div><div class="hp-wide">${field("name", t("name"), p.name, "text", true)}</div><div id="hp-brand-field">${choiceField("brand", t("brand"), categoryChoices[p.cat].brand, p.brand, true)}</div>${field("price", t("regularPrice"), p.price, "number", true)}<label class="hp-field">${t("quantity")}<select name="quantity">${Array.from({ length: 11 }, (_, i) => option(i, i, p.quantity || 1)).join("")}</select></label><label class="hp-field">${t("status")}<select name="status">${t(
        "statuses",
      )
        .map((s, i) => option(i, s, p.status))
        .join(
          "",
        )}</select></label>${choiceField("condition", t("condition"), commonChoices.condition, p.condition, true)}${choiceField("warranty", t("warranty"), commonChoices.warranty, p.warranty, true)}<label class="hp-field">${t("markNewArrival")}<select name="newArrival">${option("", t("no"), p.newArrival || "")}${option("true", t("yes"), p.newArrival || "")}</select></label><label class="hp-field">${t("markBestseller")}<select name="bestseller">${option("", t("no"), p.bestseller || "")}${option("true", t("yes"), p.bestseller || "")}</select></label><label class="hp-field">${t("discount")}<input name="discount" type="number" inputmode="numeric" min="0" max="${MAX_DISCOUNT_PERCENT}" step="1" value="${configuredDiscountPercent(p)}" aria-describedby="hp-discount-preview"><small id="hp-discount-preview" class="hp-muted hp-small" data-discount-preview aria-live="polite"></small></label><label class="hp-field">${t("salePrice")}<input name="salePrice" type="number" min="0.01" step="0.01" inputmode="decimal" value="${esc(p.salePrice || "")}" aria-describedby="hp-sale-price-help"><small id="hp-sale-price-help" class="hp-muted hp-small">${t("salePriceHelp")}</small></label><div class="hp-wide" data-computer-only>${checkGroup("purposes", t("purpose"), PURPOSES, p.purposes, purposeKey)}${checkGroup("bundles", t("bundles"), Object.keys(BUNDLES), p.bundles, bundleKey)}</div><div class="hp-wide" id="hp-device-benefits"></div></div></section><div id="hp-device-upgrades"></div><section class="hp-form-section"><h3 class="hp-section-heading">${t("spec")}</h3><div class="hp-form-grid" id="hp-category-fields"></div></section><section class="hp-form-section"><h3 class="hp-section-heading">${t("mediaInfo")}</h3><div class="hp-form-grid"><label class="hp-field hp-wide">${t("telegramPost")}<input type="text" inputmode="url" name="telegramPost" value="${esc(p.telegramPost || "")}" placeholder="https://t.me/h_m_g_pl/123"><span class="hp-muted hp-small">${t("telegramPostHint")}</span></label><label class="hp-field hp-wide">${t("photos")}<input type="file" id="hp-upload" multiple accept="image/jpeg,image/png,image/webp"><span class="hp-muted hp-small">${t("photoHint")}</span><div id="hp-upload-previews" class="hp-toprow"></div></label><label class="hp-field">${t("descUk")}<textarea name="descUk">${esc(p.descUk)}</textarea></label><label class="hp-field">${t("descPl")}<textarea name="descPl">${esc(p.descPl)}</textarea></label></div></section><section class="hp-form-section"><h2>${lang==="uk"?"SEO для пошуку":"SEO w wyszukiwarce"}</h2><p class="hp-muted">${lang==="uk"?"Орієнтири довжини — підказка, не гарантія відображення у Google.":"Zalecana długość to wskazówka, nie gwarancja wyglądu w Google."}</p><div class="hp-form-grid" data-seo-group><label class="hp-field hp-wide">SEO-заголовок українською<input name="seoTitleUk" maxlength="80" value="${esc(p.seoTitleUk||"")}" data-seo-live></label><label class="hp-field hp-wide">SEO-опис українською<textarea name="seoDescriptionUk" maxlength="300" data-seo-live>${esc(p.seoDescriptionUk||"")}</textarea></label><label class="hp-field hp-wide">Tytuł SEO po polsku<input name="seoTitlePl" maxlength="80" value="${esc(p.seoTitlePl||"")}" data-seo-live></label><label class="hp-field hp-wide">Opis SEO po polsku<textarea name="seoDescriptionPl" maxlength="300" data-seo-live>${esc(p.seoDescriptionPl||"")}</textarea></label><p data-seo-status class="hp-muted"></p></div></section>${shareButtons}<div role="alert" id="hp-form-error" class="hp-alert"></div><div class="hp-form-actions"><button type="button" class="hp-button" data-view="admin">${t("cancel")}</button><button type="submit" class="hp-button hp-primary">${lang === "pl" ? "Zapisz w bazie" : "Зберегти в базу"}</button></div></form>`;
    q('#hp-form select[name="warranty"]')?.closest(".hp-field")?.insertAdjacentHTML("afterend", `<label class="hp-field">${t("charger")}<select name="charger">${option("", t("chargerUnknown"), p.charger || "")}${["adapter", "cable", "none"].map((value) => option(value, chargerLabel(value), p.charger || "")).join("")}</select></label>`);
    q('#hp-form [name="warranty"]').closest('.hp-field').insertAdjacentHTML('afterend',passport(p,lang,true,esc));
    q('#hp-form [name="bundles"]').closest('fieldset').insertAdjacentHTML('afterend',
      `<label class="hp-field hp-wide">${lang==='uk'?'Сумка для ноутбука, zł · порожньо, якщо недоступна':'Torba na laptopa, zł · zostaw puste, jeśli niedostępna'}
      <input type="number" step="0.01" min="0.01" max="10000" name="bagPrice" value="${esc(p.bagPrice||'')}"></label>`);
    formCategory(p.cat, p);
    showUploads();
    const bagInput=q('#hp-form [name="bagPrice"]');
    if(bagInput){bagInput.disabled=Number(p.cat)!==0;bagInput.closest('label').hidden=bagInput.disabled;}
    extra.formReady(p);
    updateDiscountPreview();
  }
  for(const language of ['uk','pl'])Object.assign(dict[language],{deviceType:language==='pl'?'Typ urządzenia':'Тип пристрою',...Object.fromEntries(['connection','pickupPattern','frequencyResponse','sampleRate','wirelessRange','outputPower'].map(key=>[key,deviceFieldLabel(key,language)]))});
  function filterKeys(c) {
    if (c === APPLE_CATEGORY) return [["ram","ram"],["ssd","memory"],["screen","screen"]];
    return c === 0 || c === -1
      ? [
          ["cpu", "cpu"],
          ["generation", "generation"],
          ["ram", "ram"],
          ["ssd", "ssd"],
          ["gpu", "gpu"],
          ["screen", "screen"],
        ]
      : c === 1 || c === 2
        ? [
            ["ram", "ram"],
            ["ssd", "memory"],
            ["screen", "screen"],
            ["os", "os"],
            ["sim", "sim"],
          ]
        : c === 3
          ? [
              ["deviceType", "deviceType"],
              ["type", "type"],
              ["connection", "connection"],
              ["noise", "noise"],
            ]
          : c === 4
            ? [
                ["compatibility", "compatibility"],
                ["gps", "gps"],
                ["lte", "lte"],
              ]
            : c === 7
              ? [["deviceType","deviceType"],["consolePlatform","consolePlatform"],["consoleStorage","consoleStorage"],["consoleEdition","consoleEdition"],["discDrive","discDrive"]]
            : c === 6
              ? [["deviceType","deviceType"], ["type", "type"], ["compatibility", "compatibility"], ["bluetooth", "bluetooth"]]
              : [
                ["screen", "screen"],
                ["resolution", "resolution"],
                ["hz", "hz"],
              ];
  }
  function formCategory(c, p = {}) {
    p={...p,cat:Number(c)};
    editorDeviceCategory=Number(c);editorDeviceType=resolveDeviceType(p);p.deviceType=editorDeviceType;
    q("#hp-device-type-field").innerHTML=renderDeviceSelector(p,lang);
    const extraStorageFields = Number(c) === 0
      ? `<label class="hp-field">${t("extraStorageType")}<select name="extraStorageType">${option("", t("extraStorageNone"), p.extraStorageType || "")}${["SSD", "HDD"].map((value) => option(value, value, p.extraStorageType || "")).join("")}</select></label><label class="hp-field">${t("extraStorageCapacity")}<input name="extraStorageCapacity" type="number" min="0.1" step="any" inputmode="decimal" value="${esc(p.extraStorageCapacity || "")}" placeholder="700" aria-describedby="hp-extra-storage-help"><small id="hp-extra-storage-help" class="hp-muted hp-small">${t("extraStorageHelp")}</small></label><label class="hp-field">${t("extraStorageUnit")}<select name="extraStorageUnit">${option("", t("chargerUnknown"), p.extraStorageUnit || "")}${["GB", "TB"].map((value) => option(value, value, p.extraStorageUnit || "")).join("")}</select></label>`
      : "";
    
    q("#hp-category-fields").innerHTML=renderDeviceFields(p,lang,categoryChoices[c]||{})+extraStorageFields;
    const brand=q("#hp-brand-field");
    if(brand)brand.innerHTML='<label class="hp-field">'+t('brand')+'<input name="brand" required maxlength="80" value="'+esc(p.brand||'')+'" list="hp-device-brand-choices"><datalist id="hp-device-brand-choices">'+(categoryChoices[c]?.brand||[]).map(value=>'<option value="'+esc(value)+'"></option>').join('')+'</datalist></label>';
    q("#hp-device-upgrades").innerHTML=adminUpgrades(p,lang,esc);
    for(const group of all('[data-computer-only]')){
      group.hidden=Number(c)!==0;
      for(const input of group.querySelectorAll('input,select,textarea'))input.disabled=Number(c)!==0;
    }
    const benefits=Number(c)===0?BENEFITS:BENEFITS.filter(key=>['tested','metal','battery','light','gradeA'].includes(key));
    const bag=q('#hp-form [name="bagPrice"]');
    if(bag){bag.disabled=Number(c)!==0;bag.closest('label').hidden=bag.disabled;}
    q("#hp-device-benefits").innerHTML=checkGroup('benefits',t('advantages'),benefits,p.benefits,benefitKey);
  }
  function changeDeviceForm(nextCategory,nextType){
    const form=q('#hp-form'),data=new FormData(form),values={...Object.fromEntries(data),benefits:data.getAll('benefits').join(','),purposes:data.getAll('purposes').join(','),bundles:data.getAll('bundles').join(',')};
    deviceFieldCache[editorDeviceCategory+':'+editorDeviceType]=deviceFieldSnapshot(values);
    const type=nextType||resolveDeviceType({cat:nextCategory,name:values.name});
    const cached=deviceFieldCache[nextCategory+':'+type]||{};
    formCategory(nextCategory,switchDeviceValues(values,nextCategory,type,cached));
    extra.changed();
  }
  function showUploads() {
    q("#hp-upload-previews").innerHTML = formImages
      .map(
        (src, i) =>
          `<div style="margin-top:10px"><img src="${esc(pictureUrl(src))}" alt="${i + 1}" style="width:74px;height:64px;object-fit:contain"><button type="button" data-remove-photo="${i}" aria-label="${t("remove")} ${i + 1}">×</button>${i ? `<button type="button" data-main-photo="${i}" aria-label="${t("mainPhoto")}">★</button>` : ""}</div>`,
      )
      .join("");
  }
  function renderLogin() {
    document.documentElement.lang = lang;
    all("[data-lang]").forEach((b) =>
      b.setAttribute("aria-pressed", b.dataset.lang === lang),
    );
    q("#hp-content").innerHTML =
      `<form id="hp-login" class="hp-form hp-login"><h2>${t("login")}</h2>${!db.ready ? `<p>${t("unconfigured")}</p>` : `<label class="hp-field">${t("email")}<input name="email" type="email" required autocomplete="username"></label><label class="hp-field">${t("password")}<input name="password" type="password" required autocomplete="current-password" minlength="6"></label><p id="hp-login-error" role="alert"></p><button type="submit" class="hp-button hp-primary">${t("signin")}</button>`}</form>`;
  }
  root.addEventListener("error", (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.closest(".hp-photo,.hp-featured-image")) return;
    const placeholder = document.createElement("span");
    placeholder.className = "hp-image-fallback";
    placeholder.textContent = t("noPhoto");
    img.replaceWith(placeholder);
  }, true);
  root.addEventListener("invalid", (event) => {
    const form = event.target.form;
    if (form?.id !== "hp-form") return;
    event.preventDefault();
    const firstInvalid = form.querySelector(":invalid");
    const group=firstInvalid?.closest("details");if(group)group.open=true;
    const label = firstInvalid?.closest(".hp-field")?.firstChild?.textContent?.trim() || firstInvalid?.name || "";
    const error = q("#hp-form-error");
    const message = lang === "pl" ? `Uzupełnij wymagane pole: ${label}` : `Заповни обов’язкове поле: ${label}`;
    if (error) error.textContent = message;
    q("#hp-form .hp-inline-error")?.remove();
    if (firstInvalid) {
      const inline = document.createElement("span");
      inline.className = "hp-inline-error hp-alert";
      inline.textContent = message;
      firstInvalid.closest(".hp-field")?.append(inline);
    }
    (firstInvalid?.closest(".hp-field") || error)?.scrollIntoView({ behavior: "smooth", block: "center" });
    firstInvalid?.focus({ preventScroll: true });
  }, true);
  root.addEventListener("click", async (e) => {
    if(root.classList.contains('hp-storefront')&&mobile.handle(e))return;
    const jump=e.target.closest('[data-jump-warranty],[data-jump-section],[data-jump-terms]');
    if(jump){
      const target=document.getElementById(jump.getAttribute('aria-controls'));
      if(target&&root.contains(target)){
        if(target.matches('details'))target.open=true;
        const focus=target.querySelector('summary,h2')||target;
        if(!focus.matches('summary'))focus.tabIndex=-1;
        focus.focus({preventScroll:true});
        target.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      }
      return;
    }
    if(e.target.closest('[data-shop-reviews]')){
      const target=q('#hm-shop-reviews');
      target?.focus({preventScroll:true});
      target?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
      return;
    }
    if(e.target.closest('[data-jump-config]')){const details=q('#hm-configuration-details');if(details)details.open=true;const panel=q('#hm-product-checkout');panel?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});panel?.focus({preventScroll:true});return;}
    const link = e.target.closest("a");
    if (link?.href?.includes("t.me"))
      recordEvent(
        "telegram_click",
        view === "detail" ? selected : null,
        link.dataset.trackTarget ||
          (view === "detail" ? "telegram_product" : "telegram_contact"),
        link.dataset.trackPlacement || "",
      );
    const b = e.target.closest("button, a[data-detail], a[data-cat], a[data-start-catalog]");
    if (!b) return;
    if (b.tagName === "A") {
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0) return;
      e.preventDefault();
    }
    if (b.id === "hp-privacy-accept" || b.id === "hp-privacy-decline") {
      setAnalyticsConsent(b.id === "hp-privacy-accept");
      return;
    }
    if (b.id === "hp-privacy-settings") {
      consentOpen = true;
      renderConsent();
      const panel=q('#hp-privacy-panel');
      panel.querySelector('summary').focus({preventScroll:true});
      if(getComputedStyle(panel).position!=='fixed')panel.scrollIntoView({block:'center'});
      return;
    }
    if (busy) return;
    if(b.dataset.follow){
      const item=products.find(x=>x.id===Number(b.dataset.follow));
      if(!item||!toggleWatch(item,readLocal,writeLocal)){
        notify(lang==='pl'?'Nie udało się zapisać ustawienia.':'Не вдалося зберегти налаштування.');return;
      }
      render();
      q('.hm-follow [data-follow]')?.focus({preventScroll:true});
      return;
    }
    if(b.dataset.reserve){
      const item=products.find(x=>x.id===Number(b.dataset.reserve));
      if(view==='detail'&&item?.id===selected&&item.cat===0&&item.status===0&&stockQty(item)>0)await startTelegramOrder([item],false,true);
      return;
    }
    if(root.classList.contains('hp-storefront') && mobile.narrow.matches){
      if(b.dataset.tab)return openTab(b.dataset.tab);
      if(b.id==='hp-clear-compare'&&view==='compare'){
        compare=[];writeLocal('hmg-compare',compare);return openTab('catalog');
      }
      if(b.hasAttribute('data-search-open'))return openTab('search');
      if(b.dataset.view==='cart')return openTab('cart');
      if(b.classList.contains('hp-brand'))return openTab('home');
      if(b.dataset.view==='catalog'&&view==='detail'&&history.state?.fromShop){
        history.back();return;
      }
      if(b.dataset.view==='catalog'&&['cart','compare','detail'].includes(view))return openTab('catalog');
      if(b.dataset.view==='compare'&&compare.length)return openTab('compare');
      if(b.id==='hp-reset'&&mobile.filtering){
        filters=filters.saved?{saved:true}:{};
        all('.hm-sheet [data-filter]').forEach(field=>field.value='');
        cards();return;
      }
    }
    if (b.hasAttribute('data-search-open')) {
      const open=q('.hp-header').classList.toggle('hm-expanded');
      b.setAttribute('aria-expanded',String(open));
      if(open)q('#hp-search').focus();
      return;
    }
    if (b.dataset.heart) {
      shop.toggle(Number(b.dataset.heart));
      if(view==='catalog'&&filters.saved)cards();
      return;
    }
    if (b.hasAttribute('data-saved')) {
      savePublicHistory();
      filters={saved:true};
      cat=-1;
      search='';
      q('#hp-search').value='';
      view='catalog';
      history.pushState(null,'',catalogPath(lang));
      render();
      window.scrollTo(0,0);
      return;
    }
    if(b.dataset.view==='compare'&&!compare.length){
      notify(lang==='uk'?'Додай моделі через значок біля ціни.':'Dodaj modele ikoną obok ceny.');
      return;
    }
    if (view === "edit" && (b.dataset.view || b.dataset.lang || b.dataset.cat || b.classList.contains("hp-brand"))) {
      await extra.beforeLeave();
      if (extra.dirty && !confirm(lang === "uk" ? "Покинути редактор? Зміни ще не опубліковано. Статус локальної чернетки показано над формою." : "Opuścić edytor? Zmiany nie zostały opublikowane. Status lokalnego szkicu jest nad formularzem.")) return;
    }
    if (view === "reviewEdit" && (b.dataset.view || b.dataset.lang || b.dataset.cat) && !confirm(t("abandon"))) return;
    if (!b.dataset.grow && (b.dataset.budget || b.dataset.purpose)) {
      if(mobile.narrow.matches)savePublicHistory();
      searchTab=false;
      const gift=b.hasAttribute('data-gift-budget'); cat=gift?-1:0; search=''; q('#hp-search').value=''; filters=b.dataset.budget?{max:b.dataset.budget,...(gift?{availability:'in-stock'}:{})}:{purpose:b.dataset.purpose};
      view='catalog'; recordEvent('catalog_click',null,'catalog');
      if(mobile.narrow.matches)history.pushState(null,'',catalogPath(lang,cat));
      else history.replaceState(null,'','?catalog');
      render(); window.scrollTo(0,0); return;
    }
    if (b.dataset.clearFilter) {delete filters[b.dataset.clearFilter];render();return;}
    if (b.dataset.view==='catalog' && view==='detail') {
      view='catalog'; history.replaceState(null,'','?catalog'); render(); window.scrollTo(0,catalogScroll); return;
    }
    if (await adminCatalog.handleClick(b)) return;
    if (await extra.handleClick(b)) return;
    if (b.classList.contains("hp-brand")) {
      view = "home";
      cat = -1;
      filters = {};
      search = "";
      history.replaceState(null, "", "/");
      q("#hp-search").value = "";
      render();
      window.scrollTo(0,0);
    } else if (b.dataset.generateReport !== undefined) {
      reportOpen = true;
      reportLoading = true;
      reportError = false;
      render();
      try {
        analyticsReport = await db.getAnalyticsReport(statsDates);
      } catch {
        reportError = true;
      } finally {
        reportLoading = false;
        render();
      }
    } else if (b.dataset.closeReport !== undefined) {
      reportOpen = false;
      render();
    } else if (ANALYTICS_TREND_KEYS.includes(b.dataset.trendMetric)) {
      statsTrendMetric = b.dataset.trendMetric;
      const overview = q(".hp-analytics-overview");
      if (overview) {
        overview.outerHTML = renderAnalyticsOverview({events:analyticsEvents,range:statsDates,metric:statsTrendMetric,lang});
        q('[data-trend-metric="'+statsTrendMetric+'"]')?.focus({preventScroll:true});
      }
    } else if (b.dataset.statsDate) {
      await selectAnalyticsDates({from:b.dataset.statsDate,to:b.dataset.statsDate});
    } else if (b.dataset.statsRange) {
      const preset = b.dataset.statsRange === "yesterday" ? "yesterday" : Number(b.dataset.statsRange);
      await selectAnalyticsDates(presetAnalyticsDates(preset), preset);
    } else if (b.id === "hp-save-picks") {
      await run(async () => {
        const expected = [...draftPicks];
        const expectedExpiry = validatePicksExpiry(warsawDateTimeToUtc(expected.length ? draftPicksUntil : picksExpiryPreset("today")));
        await refresh();
        const eligibleIds = new Set(products.filter((p) => p.status === 0 && stockQty(p) > 0).map((p) => p.id));
        if (expected.some((id) => !eligibleIds.has(id))) throw Error("selectionUnavailable");
        await db.saveDailyPicks(expected, expectedExpiry);
        await refresh();
        if (dailyPicksDate !== warsawDate() || dailyPicksExpiry !== expectedExpiry || expected.length !== dailyPicks.length || expected.some((id, i) => id !== dailyPicks[i])) throw Error("saveUnconfirmed");
        resetPicksDraft();
        render();
        notify(t("dailyPicksConfirmed"));
      });
    } else if (b.dataset.statMetric) {
      statsMetric = b.dataset.statMetric;
      render();
    } else if (b.id === "hp-stat-close") {
      statsMetric = "";
      render();
    } else if (b.hasAttribute("data-start-catalog")) {
      recordEvent("catalog_click", null, "catalog");
      savePublicHistory();
      view = "home";
      cat = -1;
      const campaign = new URLSearchParams(location.search);
      history.pushState({hmg:true,view,selected,cat,search,sort,filters:{...filters},catalogScroll,scroll:0}, "", `${pagePath({lang,view})}${campaign.size ? `?${campaign}` : ""}`);
      render();
      window.scrollTo(0,0);
    } else if (b.dataset.view) {
      if (view === "edit") clearPictures();
      view = b.dataset.view;
      if (view === "picks") resetPicksDraft();
      history.replaceState(
        null,
        "",
        view === "admin"
          ? "?admin"
          : view === "stats"
            ? "?admin=stats"
            : view === "reviews"
              ? "?admin=reviews"
              : view === "activity"
                ? "?admin=activity"
              : view === "picks"
                ? "?admin=picks"
              : "/",
      );
      if (view === "cart")
        await run(async () => {
          await refresh();
          render();
        });
      else if (view === "stats") await loadAnalytics();
      else if (view === "activity") await loadAudit();
      else render();
      if(view==="compare")window.scrollTo(0,0);
    } else if (b.dataset.lang) {
      if (view === "edit") {
        clearPictures();
        view = "admin";
      }
      lang = b.dataset.lang;
      writeLocal("hmg-language", lang);
      render();
    } else if (b.dataset.cat !== undefined) {
      if (view === "edit") clearPictures();
      recordEvent("catalog_click",null,"catalog");
      savePublicHistory();
      cat = Number(b.dataset.cat);
      if((mobile.narrow.matches && filters.saved)||searchTab){
        searchTab=false;
        search="";
        q("#hp-search").value="";
        q(".hp-header").classList.remove("hm-expanded");
      }
      filters = {};
      view = "catalog";
      catalogScroll=0;
      history.pushState(null,"",catalogPath(lang,cat));
      render();
      window.scrollTo(0,0);
      savePublicHistory();
    } else if (b.dataset.detail) {
      if (view === "catalog") catalogScroll=window.scrollY;
      savePublicHistory();
      selected = Number(b.dataset.detail);
      productOptions = productDraft(selected,view==="cart" && cart.includes(selected) ? savedOptions : null);
      view = "detail";
      history.pushState({hmg:true,fromShop:true,searchTab,view:"detail",selected,cat,search,sort,filters,catalogScroll,scroll:0}, "", productPath(products.find(p=>p.id===selected)||{id:selected},lang));
      render();
      window.scrollTo(0, 0);
      mobile.transition(true);
      recordEvent("product_view", selected);
    } else if (b.hasAttribute("data-reset-config") && productOptions) {
      productOptions.bundles = "";
      productOptions.upgrades = {};
      if (productOptions.editing) applyProductOptions();
      render();priceFeedback(root);
      const panel = q(".hm-config-base");
      panel?.focus({preventScroll:true});
      const sheet = panel?.closest(".hm-sheet-scroll");
      if (sheet) sheet.scrollTop = 0;
    } else if (b.dataset.orderOne) {
      const p = products.find((p) => p.id === Number(b.dataset.orderOne));
      if (!p || p.status !== 0 || stockQty(p) < 1) return;
      await startTelegramOrder([p]);
    } else if (b.dataset.add) {
      const id = Number(b.dataset.add);
      const item = products.find(p=>p.id===id);
      if (!item || item.status!==0 || stockQty(item)<1 || productOptions?.id!==id) return;
      const adding = !cart.includes(id);
      if (adding || needsCartUpdate(item)) {
        if (adding) cart = [...cart,id];
        applyProductOptions();
      } else {
        cart = cart.filter(x=>x!==id);
        productOptions = productDraft(id);
        saveCartOptions();
      }
      writeLocal("hmg-cart", cart);
      render();
      if (adding) recordEvent("cart_add", id);
    } else if (b.dataset.remove) {
      cart = cart.filter((x) => x !== Number(b.dataset.remove));
      saveCartOptions();
      writeLocal("hmg-cart", cart);
      render();
    } else if (b.dataset.compare) {
      const id = Number(b.dataset.compare);
      if (compare.includes(id)) compare = compare.filter((x) => x !== id);
      else if (compare.length < 3) {
        const candidate=products.find(p=>p.id===id);
        const current=comparisonSelection(products,compare);
        if(!candidate) return;
        if(current.length&&current[0].cat!==candidate.cat){
          notify(lang==="uk"?"Порівнюй товари однієї категорії. Очисти попередній вибір для іншої категорії.":"Porównuj produkty z tej samej kategorii. Wyczyść poprzedni wybór, aby zmienić kategorię.");
          return;
        }
        compare = [...current.map(p=>p.id), id];
        recordEvent("compare_add", id, current.length ? "pair-"+current.map(item=>item.id).join("-") : "");
      } else {
        notify(t("compareLimit"));
        return;
      }
      writeLocal("hmg-compare", compare);
      render();
    } else if (b.id === "hp-clear-compare") {
      compare = [];
      writeLocal("hmg-compare", compare);
      if (view === "compare") view = "catalog";
      render();
    } else if (b.id === "hp-reset") {
      filters = {};
      search = "";
      q("#hp-search").value = "";
      render();
    } else if (b.id === "hp-filter-toggle") {
      const open = q(".hp-filters").classList.toggle("hp-show");
      q(".hp-filter-backdrop")?.classList.toggle("hp-show", open);
      b.setAttribute("aria-expanded", open);
    } else if (b.id === "hp-filter-close" || b.id === "hp-filter-backdrop") {
      q(".hp-filters")?.classList.remove("hp-show");
      q(".hp-filter-backdrop")?.classList.remove("hp-show");
      q("#hp-filter-toggle")?.setAttribute("aria-expanded", "false");
    } else if (b.dataset.edit || b.id === "hp-new") {
      if (!admin) return;
      clearPictures();
      editId = b.dataset.edit ? Number(b.dataset.edit) : null;
      formImages = editId
        ? [...products.find((p) => p.id === editId).images]
        : [];
      view = "edit";
      render();
    } else if (b.id === "hp-new-review" || b.dataset.editReview) {
      if (!admin) return;
      editReviewId = b.dataset.editReview ? Number(b.dataset.editReview) : null;
      reviewImage = null;
      view = "reviewEdit";
      render();
    } else if (b.dataset.deleteReview) {
      if (admin && confirm(t("deleteReview")))
        await run(async () => {
          await db.deleteReview(Number(b.dataset.deleteReview));
          await refresh();
          render();
          notify(t("saved"));
        });
    } else if (b.dataset.delete) {
      if (admin && confirm(t("confirmDelete")))
        await run(async () => {
          await db.deleteProduct(Number(b.dataset.delete));
          await refresh();
          render();
          notify(t("saved"));
        });
    } else if (b.dataset.duplicate) {
      if (admin)
        await run(async () => {
          const p = products.find((p) => p.id === Number(b.dataset.duplicate));
          const clone={ ...p, id:null, status:3 };
          for(const k of [...evidenceKeys,...Object.keys(inspections)])delete clone[k];
          clone.telegramPost='';
          if(clone.photoKind!=='model')clone.photoKind='';
          clone.benefits=csv(p.benefits).filter(k=>k!=='tested').join(',');
          await db.saveProduct(clone,p.images);
          await refresh();
          render();
          notify(t("saved"));
        });
    } else if (b.dataset.removePhoto !== undefined) {
      const [pic] = formImages.splice(Number(b.dataset.removePhoto), 1);
      if (typeof pic !== "string") URL.revokeObjectURL(pic.url);
      showUploads();
      extra.changed();
    } else if (b.dataset.mainPhoto !== undefined) {
      formImages.unshift(formImages.splice(Number(b.dataset.mainPhoto), 1)[0]);
      showUploads();
      extra.changed();
    } else if (b.dataset.image !== undefined) {
      q(".hp-gallery-panel .hp-photo img").src = pictureUrl(
        products.find((p) => p.id === selected).images[Number(b.dataset.image)],
      );
    } else if (b.id === "hp-remove-review-photo") {
      if (reviewImage && typeof reviewImage !== "string")
        URL.revokeObjectURL(reviewImage.url);
      reviewImage = "";
      renderReviewForm();
    } else if (b.dataset.landingSocial) {
      const url=new URL(landingUrl(b.dataset.landingSocial));
      const tag=q('#hm-campaign')?.value.trim();
      if(tag&&!/^[\p{L}\p{N}_. -]{1,64}$/u.test(tag)){notify(lang==='pl'?'Użyj liter, cyfr, spacji, kropki, myślnika lub _.':'Використай літери, цифри, пробіл, крапку, дефіс або _.');return;}
      if(tag)url.searchParams.set('utm_campaign',tag);
      await navigator.clipboard.writeText(url.toString());
      notify(t("linkCopied"));
    } else if (b.dataset.social) {
      const text = socialUrl(Number(b.dataset.product), b.dataset.social);
      await navigator.clipboard.writeText(text);
      notify(t("linkCopied"));
    } else if (b.id === "hp-copy" || b.id === "hp-share") {
      const url = `${location.origin}/?product=${selected}`,
        p = products.find((x) => x.id === selected),
        text = b.id === "hp-copy" ? q("#hp-message").value : url;
      if (b.id === "hp-share" && navigator.share) {
        try {
          await navigator.share({
            title: p?.name || "Hugo Media",
            text: p
              ? `${p.name} — ${money(effectivePrice(p))} zł`
              : "Hugo Media",
            url,
          });
          return;
        } catch (error) {
          if (error.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(text);
        notify(t("copied"));
      } catch {
        if (q("#hp-message")) q("#hp-message").select();
        notify(b.id === "hp-copy" ? t("copyFallback") : text);
      }
    } else if (b.id === "hp-signout") {
      await run(async () => {
        await db.signOut();
        admin = false;
        owner = false;
        view = "home";
        await refresh();
        render();
      });
    } else if (b.id === "hp-retry") {
      await initialize();
    } else if (b.id === "hp-send") {
      await run(async () => {
        const before = JSON.stringify(cart);
        await refresh();
        if (before !== JSON.stringify(cart)) {
          render();
          notify(t("stale"));
          return;
        }
        const items = products.filter((p) => cart.includes(p.id));
        if (!items.length) {
          render();
          return;
        }
        await startTelegramOrder(items,true);
      });
    }
  });
  root.addEventListener("input", (e) => {
    if (adminCatalog.handleInput(e.target)) return;
    if (e.target.id === "hp-search") {
      if (view === "edit") return;
      search = e.target.value;
      if(searchTab)window.scrollTo(0,0);
      lastSearchAnalytics="";
      scheduleSearchAnalytics();
      if (view !== "catalog") {
        view = "catalog";
        render();
      } else if (q("#hp-grid")) cards();
    } else if (e.target.matches("input[data-filter]")) {
      filters[e.target.dataset.filter] = e.target.value;
      cards();
    } else if (e.target.matches('#hp-form input[name="price"], #hp-form input[name="discount"], #hp-form input[name="salePrice"]')) {
      if (e.target.name === "discount") { const fixedInput = q('#hp-form input[name="salePrice"]'); if (fixedInput) fixedInput.value = ""; }
      updateDiscountPreview();
    }
  });
  root.addEventListener("change", async (e) => {
    const el = e.target;
    if (adminCatalog.handleChange(el)) return;
    if (el.id === "hp-picks-period") {
      draftPicksPeriod = el.value;
      if (el.value !== "custom") draftPicksUntil = picksExpiryPreset(el.value);
      q("#hp-picks-until").value = draftPicksUntil;
      updatePicksSaveButton();
      if (el.value === "custom") q("#hp-picks-until").focus();
    } else if (el.id === "hp-picks-until") {
      draftPicksUntil = el.value;
      draftPicksPeriod = "custom";
      q("#hp-picks-period").value = "custom";
      updatePicksSaveButton();
    } else if (el.matches("input[data-pick]")) {
      const id = Number(el.dataset.pick);
      if (el.checked && draftPicks.length >= 2) {
        el.checked = false;
        notify(t("dailyPicksLimit"));
        return;
      }
      draftPicks = el.checked ? [...draftPicks, id] : draftPicks.filter((item) => item !== id);
      renderDailyPicksAdmin();
      refreshIcons();
    } else if (el.id === "hp-compare-differences") {
      compareDifferences=el.checked;
      render();
      q("#hp-compare-differences")?.focus({preventScroll:true});
    } else if (el.matches("select[data-filter]")) {
      filters[el.dataset.filter] = el.value;
      cards();
    } else if (el.id === "hp-sort") {
      sort = el.value;
      cards();
    } else if (el.dataset.upgrade) {
      const id=Number(el.dataset.product),group=el.dataset.upgrade;
      if(productOptions?.id!==id || !['ram','ssd'].includes(group))return;
      productOptions.upgrades[group]=el.value;
      if(productOptions.editing)applyProductOptions();
      if(el.value)recordEvent('bundle_select',id,el.value);
      render();priceFeedback(root);q(`[data-upgrade="${group}"]:checked`)?.focus({preventScroll:true});
    } else if (el.dataset.bundle) {
      const id = Number(el.dataset.product);
      if (productOptions?.id !== id) return;
      const chosen = new Set(csv(productOptions.bundles));
      el.checked
        ? chosen.add(el.dataset.bundle)
        : chosen.delete(el.dataset.bundle);
      productOptions.bundles = [...chosen].join(",");
      if (productOptions.editing) applyProductOptions();
      if (el.checked) recordEvent("bundle_select", id,el.dataset.bundle);
      render();priceFeedback(root);q(`[data-bundle="${el.dataset.bundle}"]`)?.focus({preventScroll:true});
    } else if (el.dataset.status) {
      await run(async () => {
        await db.setStatus(Number(el.dataset.status), Number(el.value));
        await refresh();
        render();
        notify(t("saved"));
      });
    } else if (el.id === "hp-form-cat") {
      changeDeviceForm(Number(el.value));
    } else if (el.id === "hp-form-device-type") {
      changeDeviceForm(Number(q("#hp-form-cat").value),el.value);
    } else if (el.id === "hp-review-upload") {
      await run(async () => {
        const file = el.files?.[0];
        if (!file) return;
        const blob = await db.compressPhoto(file);
        if (reviewImage && typeof reviewImage !== "string")
          URL.revokeObjectURL(reviewImage.url);
        reviewImage = { blob, url: URL.createObjectURL(blob) };
        renderReviewForm();
      });
    } else if (el.id === "hp-upload") {
      await run(async () => {
        const files = [...el.files];
        if (files.length + formImages.length > MAX_IMAGES)
          throw Error("imageError");
        const converted = [];
        try {
          for (const f of files) {
            const blob = await db.compressPhoto(f);
            converted.push({ blob, url: URL.createObjectURL(blob) });
          }
          formImages.push(...converted);
          showUploads();
          extra.changed();
        } catch (e) {
          converted.forEach((p) => URL.revokeObjectURL(p.url));
          throw e;
        } finally {
          el.value = "";
        }
      });
    }
  });
  root.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    if (e.target.id === "hp-stats-date-form") {
      const values = new FormData(e.target);
      try { await selectAnalyticsDates({from:String(values.get("from")||""),to:String(values.get("to")||"")}); }
      catch { q("#hp-stats-date-error").textContent = lang === "uk"
        ? "Обери коректні дати: початок не пізніше завершення, без майбутніх дат, до 366 днів за раз."
        : "Wybierz prawidłowe daty: początek przed końcem, bez dat przyszłych, maksymalnie 366 dni naraz."; }
      return;
    }
    if (await adminCatalog.handleSubmit(e.target)) return;
    if (await extra.handleSubmit(e.target)) return;
    if (e.target.id === "hp-login") {
      const values = new FormData(e.target);
      await run(async () => {
        try {
          await db.signIn(values.get("email"), values.get("password"));
        } catch (error) {
          q("#hp-login-error").textContent = t(
            error.message === "notAdmin" ? "notAdmin" : "authError",
          );
          return;
        }
        admin = true;
        owner = await db.isOwner();
        await refresh();
        view = "admin";
        render();
      });
    }
    if (e.target.id === "hp-password-setup") {
      const values = new FormData(e.target);
      await run(async () => {
        try {
          await db.updatePassword(values.get("password"));
          passwordSetup = false;
          history.replaceState(null, "", "?admin");
          render();
          notify(t("passwordSaved"));
        } catch {
          q("#hp-password-error").textContent = t("error");
        }
      });
    }
    if (e.target.id === "hp-review-form") {
      const values = new FormData(e.target),
        review = {
          ...Object.fromEntries(values),
          id: editReviewId,
          rating: Number(values.get("rating")),
          is_published: values.get("is_published") === "true",
        };
      await run(async () => {
        await db.saveReview(review, reviewImage);
        if (reviewImage && typeof reviewImage !== "string")
          URL.revokeObjectURL(reviewImage.url);
        reviewImage = null;
        editReviewId = null;
        await refresh();
        view = "reviews";
        history.replaceState(null, "", "?admin=reviews");
        render();
        notify(t("saved"));
      });
    }
    if (e.target.id === "hp-form") {
      const values = new FormData(e.target),
        d = Object.fromEntries(values),
        p = {
          ...d,
          id: editId,
          updated_at: extra.editorBase,
          cat: Number(d.cat),
          price: Number(d.price),
          bagPrice: Number(d.cat)===0?d.bagPrice:"",
          status: Number(d.status),
          quantity: Number(d.quantity),
          purposes: values.getAll("purposes").join(","),
          benefits: values.getAll("benefits").join(","),
          bundles: values.getAll("bundles").join(","),
        };
      await run(async () => {
        const saved = await db.saveProduct(p, formImages);
        await extra.afterSave();
        clearPictures();
        await refresh();
        view = "admin";
        render();
        notify(lang === "pl"
          ? `Zapisano w bazie: ${saved.name}. Zmiany są na stronie.`
          : `Збережено в базу: ${saved.name}. Правки вже на сайті.`);
      });
    }
  });
  async function initialize() {
    loading = true;
    loadError = false;
    render();
    try {
      if (db.ready) {
        const publicRoute=adminRoute===null&&!db.authCallback;
        if(!publicRoute)await db.connect();
        const [isAdmin] = await Promise.all([publicRoute?Promise.resolve(false):db.isAdmin(), refresh(), extra.reloadSettings(publicRoute)]);
        admin = isAdmin;
        if (admin) owner = await db.isOwner();
        if (view === "picks") resetPicksDraft();
        if (view === "activity" && owner) {
          auditRows = await db.listAudit();
        }
        if (initialParams.has("product")) view = "detail";
        if (view === "stats" && admin) {
          statsLoading = true;
          try {
            analyticsEvents = await db.listAnalytics(statsDates);
          } catch {
            statsError = true;
          } finally {
            statsLoading = false;
          }
        }
      }
    } catch {
      loadError = true;
    } finally {
      loading = false;
      render();
      if (!admin && adminRoute === null) {
        recordEvent("page_view");
        if (view === "detail") recordEvent("product_view", selected);
      }
    }
  }
  window.addEventListener("beforeunload", (e) => {
    if (view === "edit" && extra.dirty) {
      extra.captureDraft();
      e.preventDefault();
      e.returnValue = "";
    }
  });
  function savePublicHistory() {
    rememberTab();
    history.replaceState({hmg:true,fromShop:view==='detail'&&Boolean(history.state?.fromShop),searchTab,view,selected,cat,search,sort,filters:{...filters},catalogScroll,scroll:window.scrollY},'',location.href);
  }
  window.addEventListener('popstate',event=>{
    rememberTab();
    const state=event.state;
    searchTab=Boolean(state?.searchTab);
    const route=currentRoute();
    lang=route.lang||lang;
    if(state?.hmg && ['home','catalog','detail','start','finder','shared','compare','cart'].includes(state.view)) {
      view=state.view; selected=state.selected; cat=state.cat; search=state.search; sort=state.sort; filters=state.filters||{}; catalogScroll=state.catalogScroll||0;
    } else {
      const params=new URLSearchParams(location.search);
      view=params.has('admin')?'admin':params.has('product')?'detail':params.has('catalog')?'catalog':params.has('finder')?'finder':route.view==='notFound'?'home':route.view;
      cat=route.cat??-1;
      selected=route.id||Number(params.get('product'))||selected;
    }
    q('#hp-search').value=search;render();window.scrollTo(0,state?.scroll||0);
    if(view==='catalog'||view==='detail')mobile.transition(view==='detail');
  });
  const extra = createEnhancements({
    root, db, esc, icon, localizedValue, readLocal, writeLocal, t, productCard, stockQty, notify, run, refresh, render, adminNav, formCategory, showUploads,
    get lang(){return lang;}, get view(){return view;}, get products(){return products;}, get reviews(){return reviews;},
    get admin(){return admin;}, get selected(){return selected;}, get editId(){return editId;}, get images(){return formImages;},
    get cart(){return cart;}, get analyticsEvents(){return analyticsEvents;}, get statsLoading(){return statsLoading;}, get statsError(){return statsError;},
    setImages(images){clearPictures();formImages=images;},
    setView(value){if(view === "edit" && value !== "edit") clearPictures();view=value;},
    addSelection(ids){cart=[...new Set([...cart,...ids])];writeLocal("hmg-cart",cart);render();},
    async openEditor(id){
      if(id&&!products.some(p=>p.id===id)){notify(lang==='uk'?'Товар видалено. Чернетка залишається на пристрої.':'Produkt usunięty. Szkic pozostaje na urządzeniu.');return;}
      clearPictures(); editId=id; formImages=id?[...products.find(p=>p.id===id).images]:[];view="edit";render();window.scrollTo(0,0);
    }
  });
  const adminCatalog = createAdminCatalog({
    root,db,esc,t,icon,money,render,refresh,notify,refreshIcons,photoUrl:pictureUrl,
    get lang(){return lang;},get admin(){return admin;},get view(){return view;},get products(){return products;},
    applyProducts(rows){
      const changed=new Map(rows.map(p=>[p.id,p]));
      products=products.map(p=>changed.get(p.id)||p);
      cart=reconcileCart(cart,products);saveCartOptions();writeLocal("hmg-cart",cart);
      compare=comparisonSelection(products,compare).map(p=>p.id);writeLocal("hmg-compare",compare);
    }
  });
  q('#hp-search').addEventListener('keydown',e=>{
    if(e.key==='Enter'&&mobile.narrow.matches)e.currentTarget.blur();
  });
  // Safari owns edge navigation. Supply it only in standalone mode without browser chrome.
  if(navigator.standalone || matchMedia('(display-mode:standalone)').matches){
    let edge;
    root.addEventListener('touchstart',e=>{
      const point=e.touches[0];
      edge=view==='detail'&&e.touches.length===1&&point.clientX<22&&!q('dialog[open]')?point:null;
    },{passive:true});
    root.addEventListener('touchend',e=>{
      const point=e.changedTouches[0];
      if(edge && point.clientX-edge.clientX>82 && Math.abs(point.clientY-edge.clientY)<48)
        q('.hp-detail-back')?.click();
      edge=null;
    },{passive:true});
  }
  const markImages=imageLoading(root);
  const shop = setupShop({root,readLocal,writeLocal,icon,recordEvent,pictureUrl,getProduct:id=>products.find(p=>p.id===id)});
  const storefront = createStorefront({heart:shop.heart,esc,t,icon,photo,productTitle,localizedValue,priceBlock,stockQty,purposeKey,reviewsBlock,money,
    get lang(){return lang;}, get compare(){return compare;}, get homepage(){return extra.homepage;}
  });
  if(adminRoute!==null && ["quality","drafts","settings","seo"].includes(adminRoute))view=adminRoute;
  if(adminRoute===null && initialParams.has("finder"))view="finder";
  if(adminRoute===null && initialParams.has("selection"))view="shared";
  if(adminRoute===null && initialParams.has("catalog"))view="catalog";
  initialize();
})();
