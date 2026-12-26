/**
 * Persian translations for runtime messages produced by the domain, database,
 * and calculation layers. The underlying layers keep stable English messages
 * (and machine-readable codes) for tests and persistence compatibility; this
 * module translates them at the UI boundary only.
 */

const FIELD_LABELS = {
  'Entry price': 'قیمت ورود',
  'Stop loss': 'حد ضرر',
  'Take profit': 'حد سود',
  'Position size': 'حجم پوزیشن',
  'Risk amount': 'مبلغ ریسک',
  'Risk percent': 'درصد ریسک',
  'Risk percentage': 'درصد ریسک',
  'Risk-to-reward ratio': 'نسبت ریسک به ریوارد',
  'Desired profit': 'سود دلخواه',
  'Desired stop distance': 'فاصله حد ضرر دلخواه',
  'Initial balance': 'موجودی اولیه',
  'Risk limit': 'سقف ریسک',
  'Drawdown limit': 'محدودیت افت سرمایه',
  'Account name': 'نام حساب',
  'Contract size': 'اندازه قرارداد',
  'Tick size': 'اندازه تیک',
  'Tick value': 'ارزش تیک',
  'Minimum volume': 'حداقل حجم',
  'Maximum volume': 'حداکثر حجم',
  'Volume step': 'گام حجم',
  'Price precision': 'دقت قیمت',
  'Conversion rate': 'نرخ تبدیل',
  'Conversion currency': 'ارز تبدیل',
  'Quote currency': 'ارز مظنه',
  'Profit currency': 'ارز سود',
  'Provider': 'ارائه‌دهنده',
  'Symbol': 'نماد',
  'Source': 'منبع',
  'Notes': 'یادداشت‌ها',
  'Reason': 'دلیل',
  'Amount': 'مبلغ',
  'Trade date': 'تاریخ معامله',
  'Realized P/L': 'سود/زیان محقق‌شده',
  'this trade': 'این معامله',
  'this instrument': 'این ابزار',
};

const FIELD_KEYS = {
  entryPrice: 'قیمت ورود',
  stopLoss: 'حد ضرر',
  takeProfit: 'حد سود',
  positionSize: 'حجم پوزیشن',
  riskAmount: 'مبلغ ریسک',
  riskPercent: 'درصد ریسک',
  riskReward: 'نسبت ریسک به ریوارد',
  desiredProfit: 'سود دلخواه',
  desiredStopDistance: 'فاصله حد ضرر دلخواه',
};

function fieldLabel(label) {
  return FIELD_LABELS[label] ?? label;
}

function fieldList(list) {
  return list
    .split(',')
    .map((part) => FIELD_KEYS[part.trim()] ?? part.trim())
    .join('، ');
}

const EXACT = {
  'Daily trading lock active: two losing trades have already been recorded for this account on this calendar day. New trade registration is disabled until the next calendar day.':
    'محدودیت روزانه معاملات فعال شد: امروز دو معامله زیان‌ده برای این حساب ثبت شده است. ثبت معامله جدید تا شروع روز بعد غیرفعال است.',
  'Choose Buy or Sell.': 'خرید یا فروش را انتخاب کنید.',
  'Choose Deposit, Withdrawal, or Manual adjustment.':
    'واریز، برداشت یا تعدیل دستی را انتخاب کنید.',
  'Choose Forex, Metal, Index, Crypto, or Other.':
    'فارکس، فلز، شاخص، رمزارز یا سایر را انتخاب کنید.',
  'Choose Win, Loss, or Breakeven.':
    'برد، باخت یا سربه‌سر را انتخاب کنید.',
  'Choose an account.': 'یک حساب انتخاب کنید.',
  'Enter an account name.': 'نام حساب را وارد کنید.',
  'Enter an amount.': 'مبلغ را وارد کنید.',
  'Enter an entry price.': 'قیمت ورود را وارد کنید.',
  'Enter a position size, or provide a stop loss / desired stop distance so it can be sized from the effective risk budget.':
    'حجم پوزیشن را وارد کنید یا حد ضرر / فاصله حد ضرر دلخواه بدهید تا از بودجه ریسک مؤثر تعیین شود.',
  'Enter a risk percentage.': 'درصد ریسک را وارد کنید.',
  'Enter a stop loss or desired stop distance, or provide a take profit with a risk-to-reward ratio so it can be calculated.':
    'حد ضرر یا فاصله حد ضرر دلخواه وارد کنید، یا حد سود را همراه نسبت ریسک به ریوارد بدهید تا محاسبه شود.',
  'Enter a symbol (for example EURUSD, EUR/USD, or XAUUSD).':
    'نماد را وارد کنید (مثلاً EURUSD، EUR/USD یا XAUUSD).',
  'Enter a take profit, desired profit, or risk-to-reward ratio to calculate the target.':
    'برای محاسبه هدف، حد سود، سود دلخواه یا نسبت ریسک به ریوارد وارد کنید.',
  'Enter a valid calendar date.': 'یک تاریخ معتبر وارد کنید.',
  'Enter an initial balance (for example 10000.00).':
    'موجودی اولیه را وارد کنید (مثلاً 10000.00).',
  'Enter an instrument symbol (for example XAUUSD).':
    'نماد ابزار را وارد کنید (مثلاً XAUUSD).',
  'Enter both a conversion currency and a positive conversion rate, or leave both blank.':
    'هم ارز تبدیل و هم نرخ تبدیل مثبت را وارد کنید، یا هر دو را خالی بگذارید.',
  'Enter the broker or data provider for this specification.':
    'نام بروکر یا ارائه‌دهنده داده را برای این مشخصات وارد کنید.',
  'Enter the trade date.': 'تاریخ معامله را وارد کنید.',
  'Enter where this specification came from (for example broker contract page).':
    'منبع این مشخصات را وارد کنید (مثلاً صفحه قرارداد بروکر).',
  'Enter a 3-letter currency code.': 'کد ارز سه‌حرفی وارد کنید.',
  'Missing or invalid currency code.': 'کد ارز ناموجود یا نامعتبر است.',
  'Missing specification value.': 'مقدار مشخصات وارد نشده است.',
  'A Loss requires a negative realized P/L.':
    'باخت نیازمند سود/زیان محقق‌شده منفی است.',
  'A Win requires a positive realized P/L.':
    'برد نیازمند سود/زیان محقق‌شده مثبت است.',
  'Breakeven requires a realized P/L of 0.00.':
    'سربه‌سر نیازمند سود/زیان محقق‌شده 0.00 است.',
  'A manual adjustment must change the balance.':
    'تعدیل دستی باید موجودی را تغییر دهد.',
  'A reason is required for a manual balance adjustment.':
    'دلیل برای تعدیل دستی موجودی الزامی است.',
  'Amount cannot be negative.': 'مبلغ نمی‌تواند منفی باشد.',
  'Amount is too large to store safely.': 'مبلغ برای ذخیره ایمن بیش‌ازحد بزرگ است.',
  'Amount must be greater than zero.': 'مبلغ باید بزرگ‌تر از صفر باشد.',
  'Amount must be a safe integer number of cents.':
    'مبلغ باید عدد صحیح ایمن بر حسب سنت باشد.',
  'Value cannot be negative.': 'مقدار نمی‌تواند منفی باشد.',
  'Value must be greater than zero.': 'مقدار باید بزرگ‌تر از صفر باشد.',
  'Risk amount must be greater than zero.':
    'مبلغ ریسک باید بزرگ‌تر از صفر باشد.',
  'Risk per trade must be between 0.01% and 100%.':
    'ریسک هر معامله باید بین ۰٫۰۱٪ تا ۱۰۰٪ باشد.',
  'Initial balance cannot be changed after the account is created.':
    'موجودی اولیه پس از ایجاد حساب قابل تغییر نیست.',
  'Account name must be 80 characters or fewer.':
    'نام حساب باید حداکثر ۸۰ نویسه باشد.',
  'Account type must be Prop, Personal, or Other.':
    'نوع حساب باید پراپ، شخصی یا سایر باشد.',
  'Account details are required to save an account.':
    'جزئیات حساب برای ذخیره الزامی است.',
  'An account is required.': 'یک حساب لازم است.',
  'An account with this name already exists.':
    'حسابی با این نام از قبل وجود دارد.',
  'Balances can only change through trades or ledger events.':
    'موجودی فقط از طریق معاملات یا رویدادهای دفتر تغییر می‌کند.',
  'Closed balance must be a safe, non-negative integer number of cents.':
    'موجودی بسته باید عدد صحیح ایمن و نامنفی بر حسب سنت باشد.',
  'Drawdown limit must be a non-negative integer number of cents.':
    'محدودیت افت سرمایه باید عدد صحیح نامنفی بر حسب سنت باشد.',
  'Initial balance must be a safe, non-negative integer number of cents.':
    'موجودی اولیه باید عدد صحیح ایمن و نامنفی بر حسب سنت باشد.',
  'Risk limit must be a non-negative integer number of cents.':
    'سقف ریسک باید عدد صحیح نامنفی بر حسب سنت باشد.',
  'Reason must be 240 characters or fewer.':
    'دلیل باید حداکثر ۲۴۰ نویسه باشد.',
  'Reason must be text.': 'دلیل باید متن باشد.',
  'A stored trade has an invalid realized P/L. No changes were applied.':
    'معامله ذخیره‌شده سود/زیان محقق‌شده نامعتبری دارد. تغییری اعمال نشد.',
  'A stored ledger entry has an invalid amount.':
    'یک مورد دفتر ذخیره‌شده مبلغ نامعتبری دارد.',
  'A valid trade id is required.': 'شناسه معامله معتبر لازم است.',
  'Trade details are required to register a trade.':
    'جزئیات معامله برای ثبت لازم است.',
  'Balance event details are required.':
    'جزئیات رویداد موجودی لازم است.',
  'Instrument specification details are required.':
    'جزئیات مشخصات ابزار لازم است.',
  'Instrument specification is required.': 'مشخصات ابزار لازم است.',
  'An instrument specification is required.': 'مشخصات ابزار لازم است.',
  'The account record could not be found in local storage.':
    'سابقه حساب در حافظه محلی پیدا نشد.',
  'The selected account could not be found in local storage.':
    'حساب انتخاب‌شده در حافظه محلی پیدا نشد.',
  'The selected account has an invalid base currency.':
    'ارز پایه حساب انتخاب‌شده نامعتبر است.',
  'The selected account has invalid risk settings.':
    'تنظیمات ریسک حساب انتخاب‌شده نامعتبر است.',
  'The instrument specification could not be found in local storage.':
    'مشخصات ابزار در حافظه محلی پیدا نشد.',
  'The trade could not be found for this account.':
    'این معامله برای حساب پیدا نشد.',
  'The trade could not be saved. No changes were applied.':
    'معامله ذخیره نشد. تغییری اعمال نشد.',
  'The trade could not be deleted. No changes were applied.':
    'معامله حذف نشد. تغییری اعمال نشد.',
  'The account could not be saved. No changes were applied.':
    'حساب ذخیره نشد. تغییری اعمال نشد.',
  'The balance event could not be recorded. No changes were applied.':
    'رویداد موجودی ثبت نشد. تغییری اعمال نشد.',
  'The specification could not be saved. No changes were applied.':
    'مشخصات ذخیره نشد. تغییری اعمال نشد.',
  'The specification could not be deleted.':
    'مشخصات حذف نشد.',
  'The specification could not be copied. No changes were applied.':
    'مشخصات کپی نشد. تغییری اعمال نشد.',
  'The stored closed balance is invalid. No changes were applied.':
    'موجودی بسته ذخیره‌شده نامعتبر است. تغییری اعمال نشد.',
  'The stored closed balance is invalid. The event was not recorded.':
    'موجودی بسته ذخیره‌شده نامعتبر است. رویداد ثبت نشد.',
  'The stored daily statistics are inconsistent. No changes were applied.':
    'آمار روزانه ذخیره‌شده ناسازگار است. تغییری اعمال نشد.',
  'The stored daily statistics are invalid. No changes were applied.':
    'آمار روزانه ذخیره‌شده نامعتبر است. تغییری اعمال نشد.',
  'The stored trade is missing its trade date. No changes were applied.':
    'تاریخ معامله ذخیره‌شده موجود نیست. تغییری اعمال نشد.',
  'This adjustment would make the closed balance negative.':
    'این تعدیل موجودی بسته را منفی می‌کند.',
  'This withdrawal would make the closed balance negative.':
    'این برداشت موجودی بسته را منفی می‌کند.',
  'This loss would make the closed balance negative.':
    'این باخت موجودی بسته را منفی می‌کند.',
  'This edit would make the closed balance negative.':
    'این ویرایش موجودی بسته را منفی می‌کند.',
  'This edit would make the closed balance exceed the safe range.':
    'این ویرایش موجودی بسته را از محدوده ایمن فراتر می‌برد.',
  'This event would make the closed balance exceed the safe range.':
    'این رویداد موجودی بسته را از محدوده ایمن فراتر می‌برد.',
  'This realized P/L is outside the safe range.':
    'این سود/زیان محقق‌شده خارج از محدوده ایمن است.',
  'This realized P/L would make the closed balance exceed the safe range.':
    'این سود/زیان محقق‌شده موجودی بسته را از محدوده ایمن فراتر می‌برد.',
  'Deleting this trade would make the closed balance negative.':
    'حذف این معامله موجودی بسته را منفی می‌کند.',
  'Deleting this trade would make the closed balance exceed the safe range.':
    'حذف این معامله موجودی بسته را از محدوده ایمن فراتر می‌برد.',
  'Trade date must use the YYYY-MM-DD format.':
    'تاریخ معامله باید قالب YYYY-MM-DD داشته باشد.',
  'Trade net P/L must be a safe integer number of cents.':
    'سود/زیان خالص معامله باید عدد صحیح ایمن بر حسب سنت باشد.',
  'Trade result must be "win", "loss", or "breakeven".':
    'نتیجه معامله باید برد، باخت یا سربه‌سر باشد.',
  'Direction must be Buy or Sell.': 'جهت باید خرید یا فروش باشد.',
  'Result must be Win, Loss, or Breakeven.':
    'نتیجه باید برد، باخت یا سربه‌سر باشد.',
  'Minimum volume cannot be greater than maximum volume.':
    'حداقل حجم نمی‌تواند از حداکثر حجم بیشتر باشد.',
  'Volume step cannot be greater than maximum volume.':
    'گام حجم نمی‌تواند از حداکثر حجم بیشتر باشد.',
  'Price precision must be a whole number between 0 and 12.':
    'دقت قیمت باید عدد صحیح بین ۰ تا ۱۲ باشد.',
  'Verification status must be Unverified or Verified.':
    'وضعیت تأیید باید تأییدنشده یا تأییدشده باشد.',
  'A specification for XAUUSD at this provider already exists.':
    'مشخصات XAUUSD برای این ارائه‌دهنده از قبل وجود دارد.',
  'The calculated monetary result is too large to store safely.':
    'نتیجه پولی محاسبه‌شده برای ذخیره ایمن بیش‌ازحد بزرگ است.',
  'Calculated risk exceeds the safe integer range.':
    'ریسک محاسبه‌شده از محدوده ایمن عدد صحیح فراتر رفته است.',
  'Calculated stop loss must be greater than zero.':
    'حد ضرر محاسبه‌شده باید بزرگ‌تر از صفر باشد.',
  'Calculated take profit must be greater than zero.':
    'حد سود محاسبه‌شده باید بزرگ‌تر از صفر باشد.',
  'For a Buy, stop loss must be below the entry price.':
    'برای خرید، حد ضرر باید پایین‌تر از قیمت ورود باشد.',
  'For a Buy, take profit must be above the entry price.':
    'برای خرید، حد سود باید بالاتر از قیمت ورود باشد.',
  'For a Sell, stop loss must be above the entry price.':
    'برای فروش، حد ضرر باید بالاتر از قیمت ورود باشد.',
  'For a Sell, take profit must be below the entry price.':
    'برای فروش، حد سود باید پایین‌تر از قیمت ورود باشد.',
  'Stop loss must be different from the entry price (zero stop distance).':
    'حد ضرر باید با قیمت ورود متفاوت باشد (فاصله حد ضرر صفر).',
  'Take profit must be different from the entry price (zero target distance).':
    'حد سود باید با قیمت ورود متفاوت باشد (فاصله هدف صفر).',
  'Desired stop distance does not match the distance between entry and stop loss.':
    'فاصله حد ضرر دلخواه با فاصله قیمت ورود و حد ضرر یکسان نیست.',
  'Desired profit does not match the potential profit at the given take profit and position size.':
    'سود دلخواه با سود بالقوه در حد سود و حجم پوزیشن داده‌شده یکسان نیست.',
  'Risk amount and risk percentage refer to different amounts. Enter one, or make them consistent.':
    'مبلغ ریسک و درصد ریسک به مبالغ متفاوتی اشاره می‌کنند. یکی را وارد کنید یا آن‌ها را هماهنگ کنید.',
  'Risk-to-reward ratio does not match the entry, stop loss, and take profit distances.':
    'نسبت ریسک به ریوارد با فاصله‌های ورود، حد ضرر و حد سود یکسان نیست.',
  'Stop distance is smaller than the instrument price precision.':
    'فاصله حد ضرر کوچک‌تر از دقت قیمت ابزار است.',
  'Stop distance must be greater than zero to calculate position size.':
    'برای محاسبه حجم پوزیشن، فاصله حد ضرر باید بزرگ‌تر از صفر باشد.',
  'Specification required / calculation unverified.':
    'مشخصات لازم است / محاسبه تأییدنشده.',
  'Specification required / calculation unverified: select an instrument with a verified specification.':
    'مشخصات لازم است / محاسبه تأییدنشده: ابزاری با مشخصات تأییدشده انتخاب کنید.',
  'A valid selected account is required for position sizing.':
    'برای تعیین حجم پوزیشن، حساب انتخاب‌شده معتبر لازم است.',
  'Risk calculation requires an account record.':
    'محاسبه ریسک به سابقه حساب نیاز دارد.',
  'Drawdown calculation requires an account record.':
    'محاسبه افت سرمایه به سابقه حساب نیاز دارد.',
  'Risk calculation requires an object with balanceCents and riskBps.':
    'محاسبه ریسک به شیئی با balanceCents و riskBps نیاز دارد.',
  'Enter a symbol (for example EURUSD, EUR/USD, or XAUUSD).':
    'نماد را وارد کنید (مثلاً EURUSD، EUR/USD یا XAUUSD).',
  'Use a 3-letter currency code such as USD, EUR, or GBP.':
    'کد ارز سه‌حرفی مانند USD، EUR یا GBP وارد کنید.',
  'Use a percentage from 0.01 to 100 with up to 2 decimal places (for example 0.5).':
    'درصدی از ۰٫۰۱ تا ۱۰۰ با حداکثر ۲ رقم اعشار وارد کنید (مثلاً ۰٫۵).',
  'Use digits with an optional decimal point (no exponents or symbols).':
    'فقط ارقام با نقطه اعشار اختیاری وارد کنید (بدون نماد علمی یا علامت).',
  'Use digits with up to 2 decimal places (for example 1250.50).':
    'فقط ارقام با حداکثر ۲ رقم اعشار وارد کنید (مثلاً 1250.50).',
  'Decimal places must be a non-negative integer.':
    'تعداد ارقام اعشار باید عدد صحیح نامنفی باشد.',
  'Decimal places must be an integer between 0 and 18.':
    'تعداد ارقام اعشار باید عدد صحیح بین ۰ تا ۱۸ باشد.',
  'Division by zero is not allowed.': 'تقسیم بر صفر مجاز نیست.',
  'A valid date is required.': 'یک تاریخ معتبر لازم است.',
  'Local data was updated in another tab. Reload TRADE COMMAND to continue.':
    'داده‌های محلی در زبانه دیگری به‌روزرسانی شد. برای ادامه TRADE COMMAND را دوباره بارگذاری کنید.',
  'An unexpected error occurred while opening local data.':
    'هنگام باز کردن داده‌های محلی خطای غیرمنتظره‌ای رخ داد.',
  'This trade submission was already saved.':
    'این ثبت معامله قبلاً ذخیره شده است.',
  'This trade submission was already saved. It was not recorded twice.':
    'این ثبت معامله قبلاً ذخیره شده است و دو بار ثبت نشد.',
  'Account creation is not available right now.':
    'ایجاد حساب در حال حاضر در دسترس نیست.',
  'Account settings are not available right now.':
    'تنظیمات حساب در حال حاضر در دسترس نیست.',
  'Editing trades is not available right now.':
    'ویرایش معاملات در حال حاضر در دسترس نیست.',
  'Adding specifications is not available right now.':
    'افزودن مشخصات در حال حاضر در دسترس نیست.',
  'Updating specifications is not available right now.':
    'به‌روزرسانی مشخصات در حال حاضر در دسترس نیست.',
  'Deleting specifications is not available right now.':
    'حذف مشخصات در حال حاضر در دسترس نیست.',
  'Copying specifications is not available right now.':
    'کپی مشخصات در حال حاضر در دسترس نیست.',
  'Unknown date': 'تاریخ نامشخص',
  'Plan followed': 'پایبندی به برنامه',
  'Plan violation': 'نقض برنامه',
  'Plan status not recorded': 'وضعیت برنامه ثبت نشده',
};

const RULES = [
  [
    /^A specification for (.+) at (.+) already exists\.$/,
    (m) => `مشخصات ${m[1]} برای ${m[2]} از قبل وجود دارد.`,
  ],
  [
    /^(.+) must be entered as a decimal string \(for example "?([^")]+)"?\)\.$/,
    (m) => `${fieldLabel(m[1])} باید به‌صورت رشته اعشاری وارد شود (مثلاً ${m[2]}).`,
  ],
  [
    /^(.+) must be a non-negative amount with at most 2 decimal places\.$/,
    (m) => `${fieldLabel(m[1])} باید مبلغ نامنفی با حداکثر ۲ رقم اعشار باشد.`,
  ],
  [
    /^(.+) must be a positive decimal number \(for example ([\d.]+)\)\.$/,
    (m) => `${fieldLabel(m[1])} باید عدد اعشاری مثبت باشد (مثلاً ${m[2]}).`,
  ],
  [
    /^(.+) must be a positive number with up to 10 decimal places\.$/,
    (m) => `${fieldLabel(m[1])} باید عدد مثبت با حداکثر ۱۰ رقم اعشار باشد.`,
  ],
  [
    /^(.+) must be a positive decimal number\.$/,
    (m) => `${fieldLabel(m[1])} باید عدد اعشاری مثبت باشد.`,
  ],
  [
    /^(.+) must be greater than zero\.$/,
    (m) => `${fieldLabel(m[1])} باید بزرگ‌تر از صفر باشد.`,
  ],
  [
    /^(.+) supports at most (\d+) decimal places for this instrument\.$/,
    (m) => `${fieldLabel(m[1])} برای این ابزار حداکثر ${m[2]} رقم اعشار پشتیبانی می‌کند.`,
  ],
  [
    /^(.+) supports at most (\d+) decimal places\.$/,
    (m) => `${fieldLabel(m[1])} حداکثر ${m[2]} رقم اعشار پشتیبانی می‌کند.`,
  ],
  [
    /^Use a 3-letter (.+) code such as USD, EUR, or JPY\.$/,
    (m) => `کد ${fieldLabel(m[1])} سه‌حرفی مانند USD، EUR یا JPY وارد کنید.`,
  ],
  [
    /^Keep this field to (\d+) characters or fewer\.$/,
    (m) => `این فیلد حداکثر ${m[1]} نویسه باشد.`,
  ],
  [
    /^Position size must be a multiple of the volume step \(([^)]+)\)\.$/,
    (m) => `حجم پوزیشن باید مضربی از گام حجم (${m[1]}) باشد.`,
  ],
  [
    /^Position size rounded down to the volume step \(([^)]+)\) at ([\d.]+) lots\.$/,
    (m) => `حجم پوزیشن به گام حجم (${m[1]}) و ${m[2]} لات گرد شد.`,
  ],
  [
    /^(Calculated|Entered) position size ([\d.]+) is (below|above) the (minimum|maximum) volume of ([\d.]+) lots\.$/,
    (m) => {
      const kind = m[3] === 'below' ? 'کمتر از' : 'بیشتر از';
      const limit = m[4] === 'minimum' ? 'حداقل' : 'حداکثر';
      return `حجم پوزیشن ${m[1] === 'Calculated' ? 'محاسبه‌شده' : 'واردشده'} ${m[2]} لات از ${limit} ${m[5]} لات ${kind} است.`;
    },
  ],
  [
    /^Calculated position size is below the minimum volume of ([\d.]+) lots\. Increase the risk budget or reduce the stop distance\.$/,
    (m) => `حجم پوزیشن محاسبه‌شده کمتر از حداقل حجم ${m[1]} لات است. بودجه ریسک را افزایش دهید یا فاصله حد ضرر را کم کنید.`,
  ],
  [
    /^Position size was capped at the maximum volume of ([\d.]+) lots\.$/,
    (m) => `حجم پوزیشن به حداکثر حجم ${m[1]} لات محدود شد.`,
  ],
  [
    /^Stop loss rounded toward entry to (\d+) decimal places to keep risk within the budget\.$/,
    (m) => `حد ضرر برای حفظ ریسک در بودجه، به سمت قیمت ورود تا ${m[1]} رقم اعشار گرد شد.`,
  ],
  [
    /^Stop loss rounded toward entry to (\d+) decimal places to respect price precision\.$/,
    (m) => `حد ضرر برای رعایت دقت قیمت، به سمت قیمت ورود تا ${m[1]} رقم اعشار گرد شد.`,
  ],
  [
    /^Take profit rounded away from entry to (\d+) decimal places to meet the desired profit\.$/,
    (m) => `حد سود برای رسیدن به سود دلخواه، دور از قیمت ورود تا ${m[1]} رقم اعشار گرد شد.`,
  ],
  [
    /^Take profit rounded away from entry to (\d+) decimal places\.$/,
    (m) => `حد سود دور از قیمت ورود تا ${m[1]} رقم اعشار گرد شد.`,
  ],
  [
    /^These inputs do not determine a unique trade plan\. Add (.+) to complete the calculation\.$/,
    (m) => `این ورودی‌ها یک برنامه معاملاتی یکتا را تعیین نمی‌کنند. برای تکمیل محاسبه ${fieldList(m[1])} را اضافه کنید.`,
  ],
  [
    /^Requested risk (.+) exceeds the account permitted budget (.+)\. Using (.+)\.$/,
    (m) => `ریسک درخواستی ${m[1]} از بودجه مجاز حساب ${m[2]} فراتر رفته است. از ${m[3]} استفاده شد.`,
  ],
  [
    /^Calculated risk (.+) exceeds the effective risk budget of (.+)\.$/,
    (m) => `ریسک محاسبه‌شده ${m[1]} از بودجه ریسک مؤثر ${m[2]} فراتر رفته است.`,
  ],
  [
    /^Rounded prices produce a risk-to-reward ratio of ([\d.]+) instead of ([\d.]+)\.$/,
    (m) => `قیمت‌های گردشده نسبت ریسک به ریوارد ${m[1]} را به‌جای ${m[2]} تولید می‌کنند.`,
  ],
  [
    /^Rounded prices or volume produce a potential profit of (.+) instead of (.+)\.$/,
    (m) => `قیمت‌ها یا حجم گردشده سود بالقوه ${m[1]} را به‌جای ${m[2]} تولید می‌کنند.`,
  ],
  [
    /^Specification required \/ calculation unverified: (.+) is missing (.+)\.$/,
    (m) => `مشخصات لازم است / محاسبه تأییدنشده: ${m[1]} فاقد ${fieldList(m[2])} است.`,
  ],
  [
    /^Specification required \/ calculation unverified: (.+) is not marked as verified\.$/,
    (m) => `مشخصات لازم است / محاسبه تأییدنشده: ${m[1]} تأییدشده علامت‌گذاری نشده است.`,
  ],
  [
    /^Specification required \/ calculation unverified: (.+) has a minimum volume above its maximum volume\.$/,
    (m) => `مشخصات لازم است / محاسبه تأییدنشده: حداقل حجم ${m[1]} بیشتر از حداکثر حجم آن است.`,
  ],
  [
    /^Specification required \/ calculation unverified: (.+) converts (.+) to (.+), not to the account currency (.+)\.$/,
    (m) => `مشخصات لازم است / محاسبه تأییدنشده: ${m[1]} ارز ${m[2]} را به ${m[3]} تبدیل می‌کند، نه به ارز حساب ${m[4]}.`,
  ],
  [
    /^Specification required \/ calculation unverified: add a positive conversion rate from (.+) to (.+) for (.+)\.$/,
    (m) => `مشخصات لازم است / محاسبه تأییدنشده: نرخ تبدیل مثبت از ${m[1]} به ${m[2]} برای ${m[3]} اضافه کنید.`,
  ],
  [
    /^Specification required \/ calculation unverified: add an explicit (.+) to (.+) conversion rate for (.+)\.$/,
    (m) => `مشخصات لازم است / محاسبه تأییدنشده: نرخ تبدیل صریح از ${m[1]} به ${m[2]} برای ${m[3]} اضافه کنید.`,
  ],
  [
    /^Copied from (.+): (.+)$/,
    (m) => `کپی‌شده از ${m[1]}: ${m[2]}`,
  ],
  [
    /^Ledger entry (\d+) is not a valid record\.$/,
    (m) => `مورد دفتر ${m[1]} سابقه معتبری نیست.`,
  ],
  [
    /^An account is required to (.+) a trade\.$/,
    (m) => `برای ${m[1] === 'register' ? 'ثبت' : m[1] === 'update' ? 'به‌روزرسانی' : 'حذف'} معامله یک حساب لازم است.`,
  ],
  [
    /^(.+?): (.+)$/,
    (m) => {
      const label = FIELD_LABELS[m[1]];
      if (!label) {
        return 'خطایی رخ داد. لطفاً ورودی‌ها را بررسی کنید.';
      }
      return `${label}: ${translateRuntimeMessageFa(m[2])}`;
    },
  ],
];

export function translateRuntimeMessageFa(message) {
  if (typeof message !== 'string') {
    return '';
  }
  const trimmed = message.trim();
  if (EXACT[trimmed]) {
    return EXACT[trimmed];
  }
  for (const [pattern, replacer] of RULES) {
    const match = pattern.exec(trimmed);
    if (match) {
      return replacer(match);
    }
  }
  return 'خطایی رخ داد. لطفاً ورودی‌ها را بررسی کنید.';
}
