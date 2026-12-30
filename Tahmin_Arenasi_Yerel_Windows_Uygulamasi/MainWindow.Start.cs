using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Threading;

namespace TahminArenasi;

/// <summary>Giriş ekranı, tekli oyun (bilgisayar rakipler) ve çok oyunculu bölüm.</summary>
public partial class MainWindow
{
    static readonly (string Name, string Hint, int Prize)[] Levels =
    {
        ("Kolay", "Rakipler sık yanılır.", 10), ("Orta", "Rakipler makul tahminler yapar.", 20), ("Zor", "Rakipler cevaba çok yaklaşır.", 30)
    };
    static readonly (string Name, string Av, string Fr, string Ef)[] BotCast =
    {
        ("ROBOT ADA", "av07", "fr10", "ef00"), ("ROBOT KAYA", "av18", "fr16", "ef00"), ("ROBOT EFSUN", "av10", "fr17", "ef00"), ("ROBOT TUNA", "av17", "fr08", "ef00")
    };
    readonly Dictionary<string, PlayerProfile> botProfiles = new(StringComparer.OrdinalIgnoreCase);
    readonly DispatcherTimer roomsTimer = new() { Interval = TimeSpan.FromSeconds(5) };
    string view = ""; string? lastRoom, soloCategory;
    bool solo; int soloRivals = 2, soloLevel = 1, soloCount = 10; string soloMode = "Klasik";
    StackPanel? roomsHost, friendsHost; Border? toast; string? seenInvite; int friendTick;

    static readonly FontFamily TitleFont = new(new Uri("pack://application:,,,/"), "./Yazi/#Arena Baslik");
    TextBlock Head(string t, double size, string color = "#FFFFFF") => new() { Text = t, FontFamily = TitleFont, FontSize = size, Foreground = BrushFrom(color), TextWrapping = TextWrapping.Wrap };
    bool IsBot(string name) => botProfiles.ContainsKey(name);
    bool InCats(string c) => solo ? soloCategory == null || string.Equals(c, soloCategory, StringComparison.OrdinalIgnoreCase) : selectedCategories.Contains(c);

    void Toast(string text)
    {
        if (toast != null) Root.Children.Remove(toast);
        var t = toast = new Border { Background = BrushFrom("#2A2347"), BorderBrush = BrushFrom("#FFCA4B"), BorderThickness = new Thickness(1.5), CornerRadius = new CornerRadius(14), Padding = new Thickness(20, 12, 20, 12), HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Bottom, Margin = new Thickness(0, 0, 0, 28), MaxWidth = 620, Child = MText(text, 15, "#FFFFFF", true) };
        Root.Children.Add(t); var off = new DispatcherTimer { Interval = TimeSpan.FromSeconds(6) }; off.Tick += (_, _) => { off.Stop(); Root.Children.Remove(t); }; off.Start();
    }
    void RefreshView() { if (view == "giris") ShowStart(); else if (view == "market") ShowMarket(); }
    string? CurrentPlayer()
    {
        if (marketPlayer == null || !previousPlayerNames.Contains(marketPlayer, StringComparer.OrdinalIgnoreCase)) marketPlayer = previousPlayerNames.OrderByDescending(GoldOf).ThenBy(x => x).FirstOrDefault();
        return marketPlayer;
    }
    void SetPlayer(string name) { marketPlayer = name; SavePreferences(); _ = Sync(name); }

    /// <summary>Yalnızca harf ve rakam alan, büyük kod kutusu.</summary>
    TextBox CodeBox(int length, double size, string label)
    {
        var b = new TextBox { MaxLength = length, Height = size * 2.1, FontSize = size, FontFamily = TitleFont, HorizontalContentAlignment = HorizontalAlignment.Center, Background = BrushFrom("#0B1230"), Foreground = Brushes.White, BorderBrush = BrushFrom("#5B6AA0") };
        AutomationProperties.SetName(b, label);
        b.TextChanged += (_, _) =>
        {
            var clean = string.Concat(b.Text.ToUpperInvariant().Replace('İ', 'I').Where(c => c is >= 'A' and <= 'Z' or >= '0' and <= '9')); if (clean == b.Text) return;
            int at = b.CaretIndex; b.Text = clean; b.CaretIndex = Math.Min(at, clean.Length);
        };
        return b;
    }

    /// <summary>İç sayfaların ortak başlığı: geri düğmesi, başlık, altın.</summary>
    DockPanel PageTop(string title, Action back, string? player)
    {
        var top = new DockPanel { Margin = new Thickness(0, 0, 0, 18), LastChildFill = false };
        var b = MarketButton("← Geri", "plain"); b.MinHeight = 42; b.Click += (_, _) => back(); top.Children.Add(b);
        var t = Head(title, 30); t.Margin = new Thickness(18, 0, 0, 0); t.VerticalAlignment = VerticalAlignment.Center; top.Children.Add(t);
        if (player != null) { var p = Purse(player); DockPanel.SetDock(p, Dock.Right); top.Children.Add(p); }
        return top;
    }
    Border Purse(string name)
    {
        var purse = new Border { CornerRadius = new CornerRadius(14), Background = BrushFrom("#2A2347"), BorderBrush = BrushFrom("#FFCA4B"), BorderThickness = new Thickness(1.5), Padding = new Thickness(16, 7, 16, 7), VerticalAlignment = VerticalAlignment.Center, Child = GoldText(GoldOf(name), 19, BrushFrom("#FFDD85")) };
        AutomationProperties.SetName(purse, "Bakiye " + Gold(GoldOf(name))); return purse;
    }

    // ---- Giriş ----
    void ShowStart()
    {
        StopTimer(); RemoveActiveProfile(); roomsTimer.Stop(); view = "giris"; solo = false; inMatch = false;
        var name = CurrentPlayer(); var body = new StackPanel { Margin = new Thickness(36, 22, 36, 26), MaxWidth = 1240 };
        var top = new DockPanel { LastChildFill = false }; body.Children.Add(top);
        var logo = new Image { Source = Kozmetik("logo"), Width = 62, Height = 62 }; RenderOptions.SetBitmapScalingMode(logo, BitmapScalingMode.HighQuality); top.Children.Add(logo);
        var brand = Head("Tahmin Arenası", 30); brand.VerticalAlignment = VerticalAlignment.Center; brand.Margin = new Thickness(12, 0, 0, 0); top.Children.Add(brand);
        if (name == null) { RenderFirstPlayer(body); Mount(body, "giris"); return; }

        var me = new StackPanel { Orientation = Orientation.Horizontal }; me.Children.Add(Portrait(EnsureProfile(name), 50));
        var mt = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(6, 0, 4, 0) }; mt.Children.Add(NameLevel(name, EnsureProfile(name).Level)); if (TitleText(EnsureProfile(name).Title, 11) is { } un) mt.Children.Add(un); mt.Children.Add(MText(IsLinked(name) ? EnsureProfile(name).SignedOut ? "Yeniden giriş yap" : serverUp == false ? "Ortak hesap, çevrimdışı" : accounts.TryGetValue(name, out var ak) && ak.Giris is { } gi ? gi.Ad : "Giriş yap ya da hesap aç" : "Giriş yap ya da hesap aç", 12, IsLinked(name) && serverUp != false ? "#7DF0DC" : "#C6D2F2")); me.Children.Add(mt);
        var acc = MarketButton(me, "plain", "Hesabım"); acc.Padding = new Thickness(8, 2, 14, 2); acc.Margin = new Thickness(12, 0, 0, 0); acc.Click += (_, _) => ShowAccount(name); DockPanel.SetDock(acc, Dock.Right); top.Children.Add(acc);
        var purse = Purse(name); DockPanel.SetDock(purse, Dock.Right); top.Children.Add(purse);

        var ask = Head("Nasıl oynamak istersin?", 38); ask.HorizontalAlignment = HorizontalAlignment.Center; ask.Margin = new Thickness(0, 26, 0, 20); body.Children.Add(ask);
        var cards = new UniformGrid { Columns = 2, Margin = new Thickness(-10, 0, -10, 0) }; body.Children.Add(cards);
        var p = EnsureProfile(name);
        FrameworkElement Pair(params (string Av, string Fr, double Size, Thickness At)[] l) { var g = new Grid { Height = 190 }; foreach (var x in l) { var e = Portrait(x.Av, x.Fr, x.Size); e.Margin = x.At; g.Children.Add(e); } return g; }
        var mine = Portrait(p, 190); mine.Margin = new Thickness(-150, 0, 0, 0); var duo = (Grid)Pair(("av07", "fr10", 160, new Thickness(170, 18, 0, 0))); duo.Children.Add(mine);
        cards.Children.Add(ModeCard("Tekli", "Bilgisayardaki rakiplere karşı tek başına oyna, kazandıkça altın topla.", "Tekli oyna", "ef06", duo, () => ShowSolo()));
        cards.Children.Add(ModeCard("Çok oyunculu", "Oda kur ya da kodla gir. Arkadaşların telefondan veya bilgisayardan katılır.", "Çok oyunculu oyna", "ef11",
            Pair(("av11", "fr20", 160, new Thickness(-240, 22, 0, 0)), ("av21", "fr30", 160, new Thickness(240, 22, 0, 0)), ("av24", "fr02", 190, new Thickness(0))), () => ShowMulti(null)));

        body.Children.Add(OyunCard(name, "kizma", "Kızma Birader", "Arkadaşlarınla ya da botlarla oyna. 2 ile 4 kişi, klasik ya da sürprizli.")); body.Children.Add(OyunCard(name, "parti", "Parti Oyunları", "Çiz Bil, Casus Kim, Yasak Kelime ve Vampir Köylü. 3 ile 12 kişi.")); body.Children.Add(PageCards(name)); body.Children.Add(DailyCard(name));
        var nav = new UniformGrid { Columns = 3, Margin = new Thickness(-6, 18, -6, 0) }; body.Children.Add(nav);
        foreach (var (t, go) in new (string, Action)[] { ("Tahmin Market", ShowMarket), ("Liderlik", ShowLeaderboard), ("Ayarlar", ShowSettings) })
        { var b = MarketButton(t, "plain"); b.MinHeight = 54; b.FontSize = 16; b.Margin = new Thickness(6, 0, 6, 0); b.Click += (_, _) => go(); nav.Children.Add(b); }

        var who = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 20, 0, 0) }; body.Children.Add(who);
        if (previousPlayerNames.Count > 1) foreach (var n in previousPlayerNames.OrderByDescending(GoldOf).ThenBy(x => x)) who.Children.Add(PlayerChip(n, n == name, () => { SetPlayer(n); ShowStart(); }));
        var add = MarketButton("+ Oyuncu ekle", "plain"); add.Margin = new Thickness(0, 0, 8, 8); add.Click += (_, _) => { if (AskNewPlayer() is { } n) { SetPlayer(n); ShowStart(); } }; who.Children.Add(add);
        Mount(body, "giris"); if (DateTime.UtcNow < NewYearEnd) Root.Children.Add(new EffectLayer("ef41") { Corner = 0, Opacity = .55 });
    }
    /// <summary>Ayrı oyunların kartı. Oyunun kendi sayfası bu pencerenin içinde, aynı hesapla açılır.</summary>
    Button OyunCard(string name, string page, string title, string note)
    {
        var g = new Grid { Height = 156 }; var im = Kozmetik(page);
        var art = new Border { CornerRadius = new CornerRadius(20), BorderBrush = BrushFrom("#F0C25A"), BorderThickness = new Thickness(2), Background = im == null ? BrushFrom("#10194D") : new ImageBrush(im) { Stretch = Stretch.UniformToFill, AlignmentY = AlignmentY.Center } }; RenderOptions.SetBitmapScalingMode(art, BitmapScalingMode.HighQuality); g.Children.Add(art);
        g.Children.Add(new Border { CornerRadius = new CornerRadius(20), Background = new LinearGradientBrush(new GradientStopCollection { new(ColorFrom("#F0070A1C"), 0), new(ColorFrom("#C8070A1C"), .42), new(ColorFrom("#10070A1C"), .78) }, 0) });
        var row = new DockPanel { Margin = new Thickness(30, 0, 30, 0), VerticalAlignment = VerticalAlignment.Center, LastChildFill = true };
        var cta = new Border { Background = BrushFrom("#FFCA4B"), CornerRadius = new CornerRadius(12), Padding = new Thickness(26, 10, 26, 10), VerticalAlignment = VerticalAlignment.Center, Child = MText("Oyna", 17, "#2A1A02", true) }; DockPanel.SetDock(cta, Dock.Right); row.Children.Add(cta);
        var t = new StackPanel { VerticalAlignment = VerticalAlignment.Center }; t.Children.Add(Head(title, 32, "#FFE6A6")); t.Children.Add(MText(note, 15, "#EEF2FF", false, 4)); row.Children.Add(t); g.Children.Add(row);
        var b = MarketButton(g, "plain", title + " oyna"); b.Background = Brushes.Transparent; b.Padding = new Thickness(0); b.BorderThickness = new Thickness(0); b.HorizontalContentAlignment = HorizontalAlignment.Stretch; b.Margin = new Thickness(0, 20, 0, 0); b.Click += (_, _) => OpenPage(name, page, title); return b;
    }
    /// <summary>Telefondaki sayfaları açan üç kart. Yeni etkinlikler sunucudan gelir, uygulamayı güncellemek gerekmez.</summary>
    UniformGrid PageCards(string name)
    {
        accounts.TryGetValue(name, out var a); var g = new UniformGrid { Columns = 3, Margin = new Thickness(-6, 20, -6, 0) };
        void Add(string title, string note, string page, string icon, string from, string to)
        {
            var row = new DockPanel { Margin = new Thickness(16, 10, 16, 10) }; var im = new Image { Source = Kozmetik("ikon-" + icon), Width = 64, Height = 64 }; RenderOptions.SetBitmapScalingMode(im, BitmapScalingMode.HighQuality); row.Children.Add(im);
            var t = new StackPanel { Margin = new Thickness(14, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center }; t.Children.Add(Head(title, 21)); t.Children.Add(MText(note, 14, "#FFFFFF", false, 2)); row.Children.Add(t);
            var b = MarketButton(new Border { CornerRadius = new CornerRadius(18), Background = new LinearGradientBrush(ColorFrom(from), ColorFrom(to), 35), Child = row }, "plain", title); b.Background = Brushes.Transparent; b.Padding = new Thickness(0); b.BorderThickness = new Thickness(0); b.HorizontalContentAlignment = HorizontalAlignment.Stretch; b.Margin = new Thickness(6, 0, 6, 0); b.Click += (_, _) => OpenPage(name, page, title); g.Children.Add(b);
        }
        Add("Günün sorusu", a?.Gunluk is not { } q ? "Aynı 5 soru, 20 altın" : q.Bitti ? $"{q.P} / 50 puan aldın" : q.I > 0 ? $"{q.I + 1}. sorudan devam et" : "Aynı 5 soru, 20 altın", "gunluk", "gunluk", "#FF7A59", "#D62D72");
        Add("Haftalık lig", a?.Lig is { } l ? $"Bu hafta {l.P} puanın var" : "Arkadaşların ve herkes", "lig", "kupa", "#1B8FE6", "#5A35E0");
        Add("Etkinlikler", "Bütün oyunlar ve yenilikler", "etkinlik", "takvim", "#12A08F", "#1C5FA8"); return g;
    }
    Button PlayerChip(string n, bool on, Action go)
    {
        var row = new StackPanel { Orientation = Orientation.Horizontal }; row.Children.Add(Portrait(EnsureProfile(n), 34)); var tx = MText(n, 13, "#FFFFFF", true); tx.Margin = new Thickness(7, 0, 0, 0); tx.VerticalAlignment = VerticalAlignment.Center; row.Children.Add(tx);
        var chip = MarketButton(row, on ? "on" : "plain", "Oyuncu " + n); chip.Padding = new Thickness(8, 3, 14, 3); chip.Margin = new Thickness(0, 0, 8, 8); chip.Click += (_, _) => go(); return chip;
    }
    Button ModeCard(string title, string text, string action, string effect, FrameworkElement art, Action go)
    {
        var s = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(26, 14, 26, 18) }; s.Children.Add(art);
        TextBlock C(TextBlock t) { t.TextAlignment = TextAlignment.Center; t.Effect = new DropShadowEffect { BlurRadius = 10, ShadowDepth = 1, Opacity = .85 }; return t; }
        s.Children.Add(C(Head(title, 32))); var d = C(MText(text, 15, "#EEF2FF", false, 4)); d.MinHeight = 42; s.Children.Add(d);
        var cta = new Border { Background = BrushFrom("#FFCA4B"), CornerRadius = new CornerRadius(12), Padding = new Thickness(26, 10, 26, 10), HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 12, 0, 0), Child = MText("Oyna", 17, "#2A1A02", true) }; s.Children.Add(cta);
        var stage = Stage(effect, s, 412, false, 20); s.HorizontalAlignment = HorizontalAlignment.Stretch;
        ((Grid)stage.Child).Children.Insert(1, new Border { CornerRadius = new CornerRadius(20), IsHitTestVisible = false, Background = new LinearGradientBrush(new GradientStopCollection { new(ColorFrom("#000A1026"), .35), new(ColorFrom("#D90A1026"), .66), new(ColorFrom("#E60A1026"), 1) }, 90) });
        var b = MarketButton(stage, "plain", action); b.Background = Brushes.Transparent; b.Padding = new Thickness(0); b.BorderThickness = new Thickness(0); b.HorizontalContentAlignment = HorizontalAlignment.Stretch; b.Margin = new Thickness(10, 0, 10, 0); b.Click += (_, _) => go(); return b;
    }
    void RenderFirstPlayer(StackPanel body)
    {
        var card = Plate("#6B5CFF", 34); card.MaxWidth = 560; card.Margin = new Thickness(0, 70, 0, 0); var s = new StackPanel(); card.Child = s; body.Children.Add(card);
        s.Children.Add(Head("Hoş geldin", 36)); s.Children.Add(MText("Adını yaz, 200 altınla başla.", 16, "#D6DEF6", false, 4));
        var input = new TextBox { MaxLength = 16, Height = 54, FontSize = 20, Margin = new Thickness(0, 18, 0, 12), Background = BrushFrom("#0B1230"), Foreground = Brushes.White, BorderBrush = BrushFrom("#5B6AA0") }; AutomationProperties.SetName(input, "Oyuncu adı"); s.Children.Add(input);
        var ok = MarketButton("Başla", "gold"); ok.MinHeight = 52; ok.FontSize = 17; ok.IsDefault = true; ok.Click += (_, _) => { if (AddPlayer(input.Text) is { } n) { SetPlayer(n); ShowStart(); } }; s.Children.Add(ok);
        input.Loaded += (_, _) => input.Focus();
    }
    string? AddPlayer(string raw)
    {
        var name = NormalizePlayerName(raw); if (string.IsNullOrWhiteSpace(name) || BotCast.Any(b => b.Name == name)) return null; if (name.Length > 16) name = name[..16].Trim();
        if (!previousPlayerNames.Contains(name, StringComparer.OrdinalIgnoreCase)) { previousPlayerNames.Add(name); previousPlayerNames = previousPlayerNames.OrderBy(x => x).ToList(); SavePlayerNames(); }
        EnsureProfile(name); SaveProfiles(); return name;
    }
    string? AskNewPlayer()
    {
        var w = new Window { Title = "Yeni oyuncu", Width = 420, SizeToContent = SizeToContent.Height, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, ResizeMode = ResizeMode.NoResize, ShowInTaskbar = false, Background = BrushFrom("#121A36") };
        var s = new StackPanel { Margin = new Thickness(24, 20, 24, 22) }; w.Content = s; s.Children.Add(Head("Yeni oyuncu", 24)); string? made = null;
        var input = new TextBox { MaxLength = 16, Height = 48, FontSize = 18, Margin = new Thickness(0, 12, 0, 14), Background = BrushFrom("#0B1230"), Foreground = Brushes.White, BorderBrush = BrushFrom("#5B6AA0") }; AutomationProperties.SetName(input, "Oyuncu adı"); s.Children.Add(input);
        var ok = MarketButton("Ekle", "gold"); ok.IsDefault = true; ok.MinHeight = 46; ok.Click += (_, _) => { made = AddPlayer(input.Text); if (made != null) w.DialogResult = true; }; s.Children.Add(ok);
        var no = MarketButton("Vazgeç", "plain"); no.IsCancel = true; no.MinHeight = 44; no.Margin = new Thickness(0, 8, 0, 0); s.Children.Add(no); input.Loaded += (_, _) => input.Focus();
        return w.ShowDialog() == true ? made : null;
    }

    // ---- Tekli ----
    void ShowSolo()
    {
        StopTimer(); RemoveActiveProfile(); view = "tekli"; var name = CurrentPlayer(); if (name == null) { ShowStart(); return; }
        var body = new StackPanel { Margin = new Thickness(36, 22, 36, 28), MaxWidth = 1000 }; body.Children.Add(PageTop("Tekli oyun", ShowStart, name));
        var cast = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center }; body.Children.Add(cast);
        void Face(PlayerProfile pr, string n) { var s = new StackPanel { Margin = new Thickness(8, 0, 8, 12) }; s.Children.Add(Portrait(pr, 140)); var t = MText(n, 14, "#FFFFFF", true); t.TextAlignment = TextAlignment.Center; s.Children.Add(t); cast.Children.Add(s); }
        Face(EnsureProfile(name), name); foreach (var b in BotCast.Take(soloRivals)) Face(new PlayerProfile { AvatarId = b.Av, FrameId = b.Fr }, b.Name);
        var card = Plate(pad: 24); var st = new StackPanel(); card.Child = st; body.Children.Add(card);
        void Pick<T>(string title, IEnumerable<(T Value, string Text)> list, T cur, Action<T> set)
        {
            st.Children.Add(MText(title, 15, "#FFFFFF", true, st.Children.Count == 0 ? 0 : 16)); var row = new WrapPanel { Margin = new Thickness(0, 8, 0, 0) }; st.Children.Add(row);
            foreach (var (v, t) in list) { var b = MarketButton(t, Equals(v, cur) ? "on" : "plain", title + ", " + t); b.MinHeight = 44; b.MinWidth = 104; b.FontSize = 14; b.Margin = new Thickness(0, 0, 8, 0); b.Click += (_, _) => { set(v); SavePreferences(); ShowSolo(); }; row.Children.Add(b); }
        }
        Pick("Rakip sayısı", Enumerable.Range(1, BotCast.Length).Select(i => (i, i.ToString())), soloRivals, v => soloRivals = v);
        Pick("Zorluk", Levels.Select((l, i) => (i, l.Name)), soloLevel, v => soloLevel = v);
        st.Children.Add(MText($"{Levels[soloLevel].Hint} Birinci olursan {Gold(Levels[soloLevel].Prize)} kazanırsın.", 14, "#FFDD85", true, 8));
        Pick("Soru sayısı", new[] { 5, 10, 20, 30 }.Select(i => (i, i.ToString())), soloCount, v => soloCount = v);
        Pick("Oyun modu", new[] { ("Klasik", "Klasik"), ("Risk (2x puan)", "Risk, iki kat puan") }, soloMode, v => soloMode = v);
        st.Children.Add(MText("Kategori", 15, "#FFFFFF", true, 16));
        var cats = new ComboBox { ItemsSource = new[] { "Tüm kategoriler" }.Concat(bank.Select(x => x.c).Distinct(StringComparer.OrdinalIgnoreCase).OrderBy(x => x)).ToList(), Height = 44, FontSize = 15, Width = 320, HorizontalAlignment = HorizontalAlignment.Left, Margin = new Thickness(0, 8, 0, 0) };
        cats.SelectedItem = soloCategory ?? "Tüm kategoriler"; cats.SelectionChanged += (_, _) => soloCategory = cats.SelectedIndex <= 0 ? null : cats.SelectedItem as string; AutomationProperties.SetName(cats, "Kategori"); st.Children.Add(cats);
        var go = MarketButton("Yarışmayı başlat", "gold"); go.MinHeight = 58; go.FontSize = 19; go.Margin = new Thickness(0, 18, 0, 0); go.Click += (_, _) => { solo = true; gameMode = soloMode; StartGame(); }; body.Children.Add(go);
        Mount(body, "tekli");
    }
    List<string> SoloCast()
    {
        botProfiles.Clear(); foreach (var b in BotCast.Take(soloRivals)) botProfiles[b.Name] = new PlayerProfile { AvatarId = b.Av, FrameId = b.Fr, EffectId = b.Ef };
        return new[] { CurrentPlayer()! }.Concat(BotCast.Take(soloRivals).Select(b => b.Name)).ToList();
    }

    /// <summary>Bilgisayar rakibin tahmini: zorluğa göre gerçek cevabın çevresinde dağılır.</summary>
    double BotGuess(Question q)
    {
        double a = q.a, u1 = 1 - Random.Shared.NextDouble(), u2 = Random.Shared.NextDouble(), n = Math.Sqrt(-2 * Math.Log(u1)) * Math.Cos(2 * Math.PI * u2);
        bool whole = a == Math.Floor(a), year = whole && a is >= 1000 and <= 2100 && (q.q.Contains("yıl", StringComparison.OrdinalIgnoreCase) || q.q.Contains("ne zaman", StringComparison.OrdinalIgnoreCase));
        if (year) return Math.Min(2026, Math.Round(a + n * new[] { 70, 28, 9 }[soloLevel]));
        double g = a * Math.Exp(n * new[] { .75, .36, .14 }[soloLevel]);
        if (whole && Math.Abs(a) <= 12) g = a + n * new[] { 3.2, 1.8, .9 }[soloLevel];
        if (a >= 0) g = Math.Max(0, g);
        if (!whole && Math.Abs(g) < 1000) return Math.Round(g, 1);
        double step = Math.Pow(10, Math.Max(0, Math.Floor(Math.Log10(Math.Max(1, Math.Abs(g)))) - 2)); return Math.Round(g / step) * step;
    }
    void BotTurn(int idx)
    {
        StopTimer(); guessBox!.IsEnabled = false; submitButton!.IsEnabled = false; rewardPanel?.Children.Clear(); timerText!.Text = ""; notice!.Text = players[idx] + " düşünüyor…";
        turnTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(900 + Random.Shared.Next(1100)) };
        turnTimer.Tick += (_, _) =>
        {
            StopTimer(); guesses[idx] = BotGuess(gameQuestions[round]); Sound("lock.wav");
            if (turn < players.Count - 1) { turn++; ShowTurn(); } else RevealRound();
        };
        turnTimer.Start();
    }

    // ---- Çok oyunculu ----
    void Busy(string text) { view = "bekle"; roomsTimer.Stop(); var s = new StackPanel { VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 220, 0, 0) }; var t = Head(text, 28); t.HorizontalAlignment = HorizontalAlignment.Center; s.Children.Add(t); Mount(s, "bekle"); }
    void ShowMulti(string? message)
    {
        StopTimer(); RemoveActiveProfile(); view = "coklu"; solo = false; var name = CurrentPlayer(); if (name == null) { ShowStart(); return; }
        var body = new StackPanel { Margin = new Thickness(36, 22, 36, 28), MaxWidth = 1160 }; body.Children.Add(PageTop("Çok oyunculu", ShowStart, name));
        if (message != null) { var m = Plate("#FF7D9C", 14); m.Margin = new Thickness(0, 0, 0, 16); m.Child = MText(message, 15, "#FFFFFF", true); body.Children.Add(m); }
        var g = new Grid(); g.ColumnDefinitions.Add(new ColumnDefinition()); g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(20) }); g.ColumnDefinitions.Add(new ColumnDefinition()); body.Children.Add(g);
        var left = new StackPanel(); g.Children.Add(left); var right = new StackPanel(); Grid.SetColumn(right, 2); g.Children.Add(right);

        var join = Plate("#6B5CFF", 24); var js = new StackPanel(); join.Child = js; left.Children.Add(join);
        js.Children.Add(Head("Kodla katıl", 24)); js.Children.Add(MText("Odayı kuranın ekranındaki 4 harfli kodu yaz.", 14, "#D6DEF6", false, 3));
        var code = CodeBox(4, 38, "Oda kodu"); code.Margin = new Thickness(0, 14, 0, 12); js.Children.Add(code);
        var enter = MarketButton("Odaya gir", "on"); enter.MinHeight = 52; enter.FontSize = 17; enter.IsDefault = true; enter.Click += (_, _) => JoinRoom(name, code.Text); js.Children.Add(enter);
        if (lastRoom != null) { var again = MarketButton(lastRoom + " odasına geri dön", "plain"); again.MinHeight = 44; again.Margin = new Thickness(0, 8, 0, 0); again.Click += (_, _) => JoinRoom(name, lastRoom); js.Children.Add(again); }
        var make = Plate("#FFCA4B", 24); make.Margin = new Thickness(0, 16, 0, 0); var ms = new StackPanel(); make.Child = ms; left.Children.Add(make);
        ms.Children.Add(Head("Oda kur", 24)); ms.Children.Add(MText("Arkadaşların kodla, linkle ya da karekodla telefondan katılır. Bu bilgisayar oyuncu ya da izleyici olabilir.", 14, "#D6DEF6", false, 3));
        var create = MarketButton("Yeni oda kur", "gold"); create.MinHeight = 52; create.FontSize = 17; create.Margin = new Thickness(0, 14, 0, 0); create.Click += (_, _) => CreateRoom(name); ms.Children.Add(create);

        var open = Plate(pad: 24); var os = new StackPanel(); open.Child = os; right.Children.Add(open); os.Children.Add(Head("Açık odalar", 24)); roomsHost = new StackPanel { Margin = new Thickness(0, 10, 0, 0), MinHeight = 178 }; os.Children.Add(roomsHost); roomsHost.Children.Add(MText("Odalar aranıyor…", 14, "#C6D2F2"));
        var here = Plate(pad: 24); here.Margin = new Thickness(0, 16, 0, 0); var hs = new StackPanel(); here.Child = hs; right.Children.Add(here); hs.Children.Add(Head("Aynı bilgisayarda oyna", 24)); hs.Children.Add(MText("2 ile 10 kişi bu ekranın başında sırayla cevap verir. İnternet gerekmez.", 14, "#D6DEF6", false, 3));
        var local = MarketButton("Bu bilgisayarda sırayla oyna", "plain"); local.MinHeight = 52; local.FontSize = 16; local.Margin = new Thickness(0, 14, 0, 0); local.Click += (_, _) => ShowSetup(); hs.Children.Add(local);
        var pals = Plate(pad: 24); pals.Margin = new Thickness(0, 16, 0, 0); var ps = new StackPanel(); pals.Child = ps; body.Children.Add(pals); ps.Children.Add(Head("Arkadaşların", 24)); friendsHost = new StackPanel { Margin = new Thickness(0, 10, 0, 0) }; ps.Children.Add(friendsHost);
        if (IsLinked(name)) friendsHost.Children.Add(MText("Yükleniyor…", 14, "#C6D2F2"));
        else { friendsHost.Children.Add(MText("Arkadaşlarını ekle, uygulamada olduklarını gör ve odalarına tek dokunuşla gir.", 14, "#D6DEF6")); var on = MarketButton("Arkadaş listemi aç", "on"); on.MinHeight = 46; on.Margin = new Thickness(0, 12, 0, 0); on.HorizontalAlignment = HorizontalAlignment.Left; on.Click += async (_, _) => { on.IsEnabled = false; Link(name); await Sync(name); if (view == "coklu") ShowMulti(serverUp == false ? "Sunucuya ulaşılamadı. İnternet bağlantını kontrol et." : null); }; friendsHost.Children.Add(on); }
        friendTick = 0; Mount(body, "coklu"); code.Loaded += (_, _) => code.Focus(); roomsTimer.Start(); LoadRooms();
    }
    async void LoadRooms()
    {
        if (view != "coklu" || roomsHost is not { } host || CurrentPlayer() is not { } name) { roomsTimer.Stop(); return; }
        if (friendTick++ % 4 == 0) LoadFriends(name, new { room = (string?)null });
        try
        {
            var l = (await Call<RoomList>("api/odalar")).Rooms; serverUp = true; if (view != "coklu" || roomsHost != host) return; host.Children.Clear();
            if (l.Count == 0) host.Children.Add(MText("Şu an açık oda yok. Yeni oda kurarsan arkadaşların burada görür.", 14, "#C6D2F2"));
            foreach (var r in l.Take(4))
            {
                var row = new DockPanel(); row.Children.Add(Portrait(r.Look?.Av ?? "av07", r.Look?.Fr ?? "fr00", 54)); var go = MText(r.Phase == "lobby" ? "Gir" : "İzle", 14, "#FFDD85", true); go.VerticalAlignment = VerticalAlignment.Center; DockPanel.SetDock(go, Dock.Right); row.Children.Add(go);
                var t = new StackPanel { Margin = new Thickness(10, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center }; t.Children.Add(MText(r.Title, 15, "#FFFFFF", true)); t.Children.Add(MText(r.N + " oyuncu" + (r.Phase == "lobby" ? "" : ", oyun sürüyor"), 12, "#C6D2F2")); row.Children.Add(t);
                var b = MarketButton(row, "plain", r.Title + ", odaya gir"); b.HorizontalContentAlignment = HorizontalAlignment.Stretch; b.Padding = new Thickness(10, 4, 16, 4); b.Margin = new Thickness(0, 0, 0, 8); b.Click += (_, _) => JoinRoom(name, r.Code); host.Children.Add(b);
            }
        }
        catch (Exception ex) when (NetFail(ex)) { serverUp = false; if (view == "coklu" && roomsHost == host) { host.Children.Clear(); host.Children.Add(MText("Sunucuya ulaşılamıyor. Aynı bilgisayarda sırayla oynayabilirsin.", 14, "#FFB3C4")); } }
    }

    /// <summary>Arkadaş listesini tazeler; istek, kabul ve davet işlemleri de buradan geçer.</summary>
    async void LoadFriends(string name, object body)
    {
        if (friendsHost is not { } host || !IsLinked(name)) return;
        try
        {
            var f = await Friends(EnsureProfile(name).Token!, body); if (view != "coklu" || friendsHost != host) return;
            if (f.Error != null) { Toast(f.Error); return; } if (f.Msg != null) Toast(f.Msg);
            if (host.Children.OfType<DockPanel>().Any(d => d.Children.OfType<TextBox>().Any(t => t.Text != "")) && f.Msg == null) return;      // yazılan kod silinmesin
            host.Children.Clear();
            var add = new DockPanel(); host.Children.Add(add); var mine = MText("Arkadaş kodun  " + f.Code, 17, "#FFDD85", true); mine.VerticalAlignment = VerticalAlignment.Center; mine.Margin = new Thickness(0, 0, 20, 0); add.Children.Add(mine);
            var go = MarketButton("İstek gönder", "on"); go.MinHeight = 46; go.Margin = new Thickness(10, 0, 0, 0); DockPanel.SetDock(go, Dock.Right); add.Children.Add(go); var box = CodeBox(6, 22, "Arkadaş kodu"); add.Children.Add(box);
            go.Click += (_, _) => { if (box.Text.Length == 6) LoadFriends(name, new { act = "ekle", code = box.Text, name }); else Toast("Arkadaş kodu 6 karakterdir."); };
            foreach (var x in f.Gelen) host.Children.Add(FriendRow(x, "Arkadaşlık isteği gönderdi", ("Kabul et", () => LoadFriends(name, new { act = "kabul", pid = x.Pid })), ("Reddet", () => LoadFriends(name, new { act = "sil", pid = x.Pid }))));
            foreach (var x in f.List) host.Children.Add(x.Room != null ? FriendRow(x, "Şu an bir odada", ("Odasına katıl", () => JoinRoom(name, x.Room))) : FriendRow(x, x.On ? "Çevrimiçi" : "Çevrimdışı"));
            if (f.List.Count == 0 && f.Gelen.Count == 0) host.Children.Add(MText("Arkadaşının kodunu yaz ya da kendi kodunu ona gönder.", 14, "#C6D2F2", false, 10));
            if (f.Davet.FirstOrDefault() is { Room: { } room } d && seenInvite != d.Pid + room)
            {
                seenInvite = d.Pid + room; bool yes = Dialog($"{d.Name} seni odasına çağırıyor.", "Davet", "Katıl"); LoadFriends(name, new { act = "gordu" }); if (yes && view == "coklu") JoinRoom(name, room);
            }
        }
        catch (Exception ex) when (NetFail(ex)) { if (view == "coklu" && friendsHost == host && host.Children.Count == 1) { host.Children.Clear(); host.Children.Add(MText("Arkadaş listesi yüklenemedi. İnternet bağlantını kontrol et.", 14, "#FFB3C4")); } }
    }
    FrameworkElement FriendRow(Friend x, string note, params (string Text, Action Go)[] acts)
    {
        var d = new DockPanel { Margin = new Thickness(0, 10, 0, 0) }; d.Children.Add(Portrait(x.Av, x.Fr, 58));
        foreach (var (t, go) in acts.Reverse().Prepend(("Karne", (Action)(() => ShowCard(x)))).Where(a => a.Item1 != "Karne" || !acts.Any(b => b.Text == "Kabul et"))) { var b = MarketButton(t, t is "Reddet" or "Karne" ? "plain" : "gold", x.Name + ", " + t); b.VerticalAlignment = VerticalAlignment.Center; b.Margin = new Thickness(8, 0, 0, 0); b.Click += (_, _) => go(); DockPanel.SetDock(b, Dock.Right); d.Children.Add(b); }
        var s = new StackPanel { Margin = new Thickness(10, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center }; s.Children.Add(NameLevel(x.Name, x.Sv)); if (TitleText(x.Un) is { } u) s.Children.Add(u); s.Children.Add(MText(note, 13, x.On ? "#7DF0DC" : "#C6D2F2")); d.Children.Add(s); return d;
    }
}
