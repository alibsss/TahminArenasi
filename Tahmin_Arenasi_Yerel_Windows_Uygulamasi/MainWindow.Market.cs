using System.Globalization;
using System.IO;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Animation;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;

namespace TahminArenasi;

/// <summary>Tahmin Market: vitrin, ürünler, Deneme Odası, koleksiyonlar, envanter ve jokerler.</summary>
public partial class MainWindow
{
    static readonly CultureInfo Tr = CultureInfo.GetCultureInfo("tr-TR");
    static readonly (string Reward, string Name, string About, int Price)[] MarketJokers =
    {
        ("+10 SANİYE", "Ek Süre", "Sıran gelince süreye 10 saniye ekler.", 40),
        ("İPUCU", "İpucu", "Cevabın bulunduğu geniş aralığı gösterir.", 60),
        ("SORU DEĞİŞTİRME", "Soru Değiştir", "Soruyu yeni bir soruyla değiştirir.", 70),
        ("CASUS", "Casus", "Kilitlenen rakip tahminlerini gösterir.", 90),
        ("GÜÇLÜ İPUCU", "Güçlü İpucu", "Cevabın bulunduğu dar aralığı gösterir.", 110),
        ("X2 PUAN", "Çift Puan", "O soruda kazandığın puanı ikiye katlar.", 130),
    };
    static readonly Dictionary<string, BitmapImage?> kozmetikImages = new();
    static ControlTemplate? marketButtonTemplate;
    ScrollViewer? marketScroll; string marketShown = "";
    string marketTab = "vitrin";
    string? marketPlayer;

    static MarketItem? FindItem(string? id) => MarketCatalog.FirstOrDefault(x => x.Id == id);
    static bool Owns(PlayerProfile p, MarketItem x) => (x.Price == 0 && !x.Retired && x.Level == 0) || p.Owned.Contains(x.Id);
    static bool Wears(PlayerProfile p, MarketItem x) => x.Kind == "avatar" ? p.AvatarId == x.Id && string.IsNullOrWhiteSpace(p.CustomAvatarPath) : x.Kind == "frame" ? p.FrameId == x.Id : p.EffectId == x.Id;
    int GoldOf(string name) => playerBalances.TryGetValue(name, out var b) ? b : 200;
    static string Gold(int n) => n.ToString("N0", Tr) + " altın";
    static (string Name, string Color) RarityOf(MarketItem x) => x.Level > 0 ? ($"{x.Level}. seviye ödülü", "#FFCA4B") : x.Price <= 0 ? ("Ücretsiz", "#AAB6CC") : x.Price <= 250 ? ("Yaygın", "#AAB6CC") : x.Price <= 450 ? ("Alışılmadık", "#75DDAA")
        : x.Price <= 700 ? ("Nadir", "#62D6FF") : x.Price <= 1000 ? ("Destansı", "#C3A5FF") : ("Efsanevi", "#FFCA4B");

    static BitmapImage? Kozmetik(string id)
    {
        if (kozmetikImages.TryGetValue(id, out var hit)) return hit;
        BitmapImage? img = null;
        try
        {
            var res = Application.GetResourceStream(new Uri("pack://application:,,,/Kozmetik/" + id + ".png"));
            if (res != null) using (res.Stream) { img = new BitmapImage(); img.BeginInit(); img.CacheOption = BitmapCacheOption.OnLoad; img.StreamSource = res.Stream; img.EndInit(); img.Freeze(); }
        }
        catch (IOException) { }           // görseli olmayan eski ürünler çizimle gösterilir
        return kozmetikImages[id] = img;
    }
    static BitmapImage? LoadPhoto(string? path)
    {
        if (string.IsNullOrWhiteSpace(path) || !File.Exists(path)) return null;
        try { var b = new BitmapImage(); b.BeginInit(); b.CacheOption = BitmapCacheOption.OnLoad; b.CreateOptions = BitmapCreateOptions.IgnoreImageCache; b.DecodePixelWidth = 360; b.UriSource = new Uri(path); b.EndInit(); b.Freeze(); return b; }
        catch { return null; }
    }

    FrameworkElement Portrait(PlayerProfile p, double size) => Portrait(p.AvatarId, p.FrameId, size, p.CustomAvatarPath);

    /// <summary>Avatar ve çerçeve tek parça. size: çerçevenin dış ölçüsü.</summary>
    FrameworkElement Portrait(string avatarId, string frameId, double size, string? photo = null, bool lively = false)
    {
        var box = new Grid { Width = size, Height = size };
        double face = size / 1.915; var avatar = FindItem(avatarId); var frame = FindItem(frameId); var ring = Kozmetik(frameId);
        if (ring == null && (frame == null || frame.Price == 0)) face = size * .74;
        ImageSource? src = LoadPhoto(photo) ?? Kozmetik(avatarId);
        var disc = new Grid { Width = face, Height = face, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center };
        disc.Children.Add(new Ellipse { Fill = new RadialGradientBrush(ColorFrom("#3F67C8"), ColorFrom(avatar?.Back ?? "#1B2A63")) });
        if (src != null)
        {
            var brush = new ImageBrush(src) { Stretch = Stretch.UniformToFill }; RenderOptions.SetBitmapScalingMode(brush, BitmapScalingMode.HighQuality);
            disc.Children.Add(new Ellipse { Fill = brush });
        }
        else disc.Children.Add(new TextBlock { Text = avatar?.Icon ?? "🙂", FontSize = Math.Max(8, face * .56), Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center });
        box.Children.Add(disc);
        if (ring != null)
        {
            var img = new Image { Source = ring, Width = size, Height = size }; RenderOptions.SetBitmapScalingMode(img, BitmapScalingMode.HighQuality); box.Children.Add(img);
            if (lively && SystemParameters.ClientAreaAnimation)
                img.BeginAnimation(OpacityProperty, new DoubleAnimation(.82, 1, TimeSpan.FromMilliseconds(900)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever });
        }
        else
        {
            var c = frameId switch { "fr19" => ("#E8FFFF", "#55D9FF"), "fr21" => ("#C2CCD8", "#4A586B"), "fr24" => ("#D6D8DF", "#777F8E"), "fr25" => ("#F8FFFF", "#38465A"), "fr27" => ("#FFFFFF", "#7CEBFF"), _ => ("#DDE8FF", "#7B93D8") };
            box.Children.Add(new Ellipse { Width = face * 1.06, Height = face * 1.06, StrokeThickness = Math.Max(1.5, face * (frame is { Price: > 0 } ? .09 : .03)), Stroke = new LinearGradientBrush(ColorFrom(c.Item1), ColorFrom(c.Item2), 45), HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center });
        }
        return box;
    }

    // ---- Küçük parçalar ----
    static ControlTemplate ButtonTemplate() => marketButtonTemplate ??= (ControlTemplate)XamlReader.Parse(
        "<ControlTemplate xmlns='http://schemas.microsoft.com/winfx/2006/xaml/presentation' xmlns:x='http://schemas.microsoft.com/winfx/2006/xaml' TargetType='Button'>" +
        "<Grid><Border x:Name='b' CornerRadius='11' Background='{TemplateBinding Background}' BorderBrush='{TemplateBinding BorderBrush}' BorderThickness='{TemplateBinding BorderThickness}' Padding='{TemplateBinding Padding}'>" +
        "<ContentPresenter HorizontalAlignment='{TemplateBinding HorizontalContentAlignment}' VerticalAlignment='Center'/></Border>" +
        "<Border x:Name='f' CornerRadius='13' Margin='-2' BorderThickness='2' BorderBrush='#FFFFFF' Visibility='Collapsed' IsHitTestVisible='False'/></Grid>" +
        "<ControlTemplate.Triggers><Trigger Property='IsMouseOver' Value='True'><Setter TargetName='b' Property='Opacity' Value='.86'/></Trigger>" +
        "<Trigger Property='IsKeyboardFocused' Value='True'><Setter TargetName='f' Property='Visibility' Value='Visible'/></Trigger>" +
        "<Trigger Property='IsEnabled' Value='False'><Setter TargetName='b' Property='Opacity' Value='.6'/></Trigger></ControlTemplate.Triggers></ControlTemplate>");

    /// <summary>style: gold = satın al, on = seçili ya da ana işlem, plain = ikincil.</summary>
    Button MarketButton(object content, string style, string? label = null)
    {
        var (bg, line, fg) = style switch { "gold" => ("#FFCA4B", "#FFE49A", "#2A1A02"), "on" => ("#6B5CFF", "#A99EFF", "#FFFFFF"), "ok" => ("#157A56", "#3FBF8E", "#FFFFFF"), _ => ("#1B2747", "#43527C", "#EAF0FF") };
        var b = new Button { Content = content, Template = ButtonTemplate(), Background = BrushFrom(bg), BorderBrush = BrushFrom(line), Foreground = BrushFrom(fg), BorderThickness = new Thickness(1.5), Padding = new Thickness(12, 7, 12, 7), MinHeight = 36, FontSize = 13, FontWeight = FontWeights.Bold, Cursor = System.Windows.Input.Cursors.Hand };
        if (label != null) AutomationProperties.SetName(b, label);
        return b;
    }
    FrameworkElement Coin(double s) => new Ellipse { Width = s, Height = s, Fill = new RadialGradientBrush(ColorFrom("#FFF6C8"), ColorFrom("#E08A00")), Stroke = BrushFrom("#8A5200"), StrokeThickness = Math.Max(1, s / 11), VerticalAlignment = VerticalAlignment.Center };
    StackPanel GoldText(int n, double size, Brush fg)
    {
        var s = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center };
        s.Children.Add(Coin(size)); var t = Text(n.ToString("N0", Tr), size, fg, true); t.Margin = new Thickness(5, 0, 0, 0); t.VerticalAlignment = VerticalAlignment.Center; s.Children.Add(t); return s;
    }
    TextBlock MText(string t, double z, string color, bool bold = false, double top = 0) { var x = Text(t, z, BrushFrom(color), bold); x.Margin = new Thickness(0, top, 0, 0); return x; }
    Border Plate(string border = "#3A4A78", double pad = 16) => new() { CornerRadius = new CornerRadius(18), BorderThickness = new Thickness(1.5), BorderBrush = BrushFrom(border), Padding = new Thickness(pad), Background = new LinearGradientBrush(ColorFrom("#1C2850"), ColorFrom("#121A36"), 60) };

    /// <summary>Efektli sahne: arkada parçacıklar, ortada avatar.</summary>
    Border Stage(string effectId, FrameworkElement? child, double height, bool frozen, double corner = 14)
    {
        var g = new Grid(); g.Children.Add(new EffectLayer(effectId, frozen) { Corner = corner }); if (child != null) { child.HorizontalAlignment = HorizontalAlignment.Center; child.VerticalAlignment = VerticalAlignment.Center; g.Children.Add(child); }
        return new Border { Height = height, CornerRadius = new CornerRadius(corner), Background = new RadialGradientBrush(ColorFrom(EffectLayer.BackOf(effectId) ?? "#2A3C78"), ColorFrom("#0C1330")) { RadiusX = .9, RadiusY = .9 }, Child = g };
    }

    /// <summary>Marketin kendi penceresi. confirm verilirse onay ister, verilmezse yalnızca bilgi gösterir.</summary>
    bool Dialog(string message, string title, string? confirm = null)
    {
        var w = new Window { Title = title, Width = 460, SizeToContent = SizeToContent.Height, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, ResizeMode = ResizeMode.NoResize, ShowInTaskbar = false, Background = BrushFrom("#121A36") };
        var s = new StackPanel { Margin = new Thickness(24, 20, 24, 22) }; s.Children.Add(Head(title, 24)); s.Children.Add(MText(message, 15, "#E4EAFF", false, 10));
        var row = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, Margin = new Thickness(0, 20, 0, 0) }; s.Children.Add(row);
        if (confirm != null) { var no = MarketButton("Vazgeç", "plain"); no.IsCancel = true; no.MinWidth = 110; no.MinHeight = 42; no.Margin = new Thickness(0, 0, 10, 0); row.Children.Add(no); }
        var ok = MarketButton(confirm ?? "Tamam", confirm != null ? "gold" : "on"); ok.IsDefault = true; ok.IsCancel = confirm == null; ok.MinWidth = 130; ok.MinHeight = 42; ok.Click += (_, _) => w.DialogResult = true; row.Children.Add(ok);
        w.Content = s; return w.ShowDialog() == true;
    }

    // ---- Sayfa ----
    void ShowMarket()
    {
        StopTimer(); RemoveActiveProfile(); roomsTimer.Stop(); if (view != "market") _ = Sync(marketPlayer); view = "market";
        if (marketPlayer == null || !previousPlayerNames.Contains(marketPlayer, StringComparer.OrdinalIgnoreCase)) marketPlayer = previousPlayerNames.OrderByDescending(GoldOf).ThenBy(x => x).FirstOrDefault();
        var name = marketPlayer; if (name != null) CheckSets(name);

        var body = new StackPanel { Margin = new Thickness(28, 18, 28, 28), MaxWidth = 1344 };
        body.Children.Add(PageTop("Tahmin Market", ShowStart, name));

        if (name == null)
        {
            var empty = Plate(); empty.Child = MText("Önce ana menüden bir oyuncu ekle. Her yeni oyuncu 200 altınla başlar.", 15, "#D6DEF6"); body.Children.Add(empty); Mount(body, "market"); return;
        }
        if (previousPlayerNames.Count > 1)
        {
            var who = new WrapPanel { Margin = new Thickness(0, 0, 0, 12) };
            foreach (var n in previousPlayerNames.OrderByDescending(GoldOf).ThenBy(x => x))
            {
                who.Children.Add(PlayerChip(n, n == name, () => { SetPlayer(n); ShowMarket(); }));
            }
            body.Children.Add(who);
        }
        var tabs = new WrapPanel { Margin = new Thickness(0, 0, 0, 10) };
        foreach (var (k, t) in new[] { ("vitrin", "Vitrin"), ("avatar", "Avatarlar"), ("frame", "Çerçeveler"), ("effect", "Efektler"), ("react", "Tepkiler"), ("set", "Özel Koleksiyonlar"), ("mine", "Envanterim"), ("joker", "Jokerler") })
        {
            var b = MarketButton(t, k == marketTab ? "on" : "plain"); b.MinHeight = 42; b.FontSize = 14; b.Padding = new Thickness(18, 8, 18, 8); b.Margin = new Thickness(0, 0, 8, 8);
            b.Click += (_, _) => { marketTab = k; ShowMarket(); }; tabs.Children.Add(b);
        }
        body.Children.Add(tabs);
        var p = EnsureProfile(name);
        switch (marketTab)
        {
            case "set": RenderSets(body, name, p); break;
            case "mine": RenderMine(body, name, p); break;
            case "joker": RenderJokers(body, name); break;
            case "react": RenderReacts(body, name, p); break;
            case "vitrin": RenderShowcase(body, name, p); break;
            default:
                var grid = new WrapPanel { Margin = new Thickness(0, 0, -12, 0) };
                foreach (var x in MarketCatalog.Where(x => x.Kind == marketTab && (OnSale(x) || x.Level > 0 || p.Owned.Contains(x.Id))).OrderBy(x => x.Level).ThenBy(x => !x.NewYear || !OnSale(x)).ThenBy(x => x.Retired).ThenBy(x => x.Price)) grid.Children.Add(ItemCard(name, p, x));
                body.Children.Add(grid); break;
        }
        Mount(body, "market|" + marketTab + "|" + marketPlayer);
    }
    void Mount(FrameworkElement body, string key)
    {
        // Aynı sekme yenilenirken kaydırma yeri korunur; satın alınca sayfa başa atlamaz.
        double keep = marketShown == key && marketScroll != null && Root.Children.Contains(marketScroll) ? marketScroll.VerticalOffset : 0;
        Root.Children.Clear(); marketShown = key;
        Root.Children.Add(marketScroll = new ScrollViewer { Content = body, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled,
            Background = new LinearGradientBrush(new GradientStopCollection { new(ColorFrom("#241A5E"), 0), new(ColorFrom("#0E1534"), .45), new(ColorFrom("#0A1026"), 1) }, 65) });
        marketScroll.ScrollToVerticalOffset(keep);
    }

    FrameworkElement Preview(PlayerProfile p, MarketItem x, double height, bool frozen = true) => x.Kind switch
    {
        "avatar" => Stage("ef00", Portrait(x.Id, "fr00", height * .98), height, frozen),
        "frame" => Stage("ef00", Portrait(p.AvatarId, x.Id, height * .98, p.CustomAvatarPath), height, frozen),
        _ => Stage(x.Id, x.Price == 0 ? MText("Efekt yok", 14, "#C6D2F2", true) : null, height, frozen)
    };

    Border ItemCard(string name, PlayerProfile p, MarketItem x)
    {
        bool owned = Owns(p, x), worn = Wears(p, x); var (rn, rc) = RarityOf(x);
        var card = Plate(worn ? "#FFCA4B" : x.Price > 1000 ? "#8A6BFF" : "#3A4A78", 12); card.Width = 214; card.Margin = new Thickness(0, 0, 12, 12);
        var s = new StackPanel(); card.Child = s; s.Children.Add(Preview(p, x, 150));
        s.Children.Add(MText(x.Name, 15, "#FFFFFF", true, 9)); s.Children.Add(MText(x.Retired ? "Satıştan kalktı" : x.Special ? "Özel gün ürünü" : x.NewYear ? OnSale(x) ? "15 Ocak'a kadar" : "Yılbaşı 2027" : rn, 12, rc, true, 1));
        var act = owned ? MarketButton(worn ? "Kullanılıyor" : "Kullan", worn ? "ok" : "on", x.Name + (worn ? ", kullanılıyor" : ", kullan"))
                        : x.Level > 0 ? MarketButton($"{x.Level}. seviyede açılır", "plain", x.Name + $", {x.Level}. seviyede açılır") : MarketButton(PriceRow(x), "gold", x.Name + ", " + Gold(x.Price) + ", satın al");
        act.Margin = new Thickness(0, 9, 0, 0); act.IsEnabled = !worn && (owned || x.Level == 0); act.Click += (_, _) => { if (owned) Wear(name, x); else if (Buy(name, new[] { x })) Wear(name, x); }; s.Children.Add(act);
        var look = MarketButton("Önizle", "plain", x.Name + ", önizle"); look.Margin = new Thickness(0, 7, 0, 0); look.Click += (_, _) => TryRoom(name, x.Id); s.Children.Add(look);
        return card;
    }
    FrameworkElement PriceRow(MarketItem x)
    {
        var r = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Center }; r.Children.Add(GoldText(x.Price, 14, BrushFrom("#2A1A02")));
        var t = MText("Satın al", 13, "#2A1A02", true); t.Margin = new Thickness(9, 0, 0, 0); t.VerticalAlignment = VerticalAlignment.Center; r.Children.Add(t); return r;
    }

    // ---- Alım ve kuşanma ----
    void Wear(string name, MarketItem x)
    {
        var p = EnsureProfile(name); if (!Owns(p, x)) return;
        SetWorn(p, x); RecordWear(name, x); SaveProfiles(); ShowMarket(); _ = Sync(name);
    }
    static void SetWorn(PlayerProfile p, MarketItem x)
    {
        if (x.Kind == "avatar") { p.AvatarId = x.Id; p.AvatarIcon = x.Icon; p.CustomAvatarPath = null; }
        else if (x.Kind == "frame") p.FrameId = x.Id; else p.EffectId = x.Id;
    }
    /// <summary>Onay alır, bakiyeyi düşürür ve kaydeder. Sahip olunan ürün ikinci kez alınmaz.</summary>
    bool Buy(string name, IReadOnlyCollection<MarketItem> items)
    {
        var p = EnsureProfile(name); var list = items.Where(x => !Owns(p, x) && OnSale(x)).DistinctBy(x => x.Id).ToList(); if (list.Count == 0) return false;
        int cost = list.Sum(x => x.Price), gold = GoldOf(name); var names = string.Join(", ", list.Select(x => x.Name));
        if (gold < cost) { Dialog($"{names}\n\nFiyat: {Gold(cost)}\nBakiyen: {Gold(gold)}\n\n{Gold(cost - gold)} daha kazanman gerekiyor.", "Altın yetmiyor"); return false; }
        if (!Dialog($"{names}\n\nFiyat: {Gold(cost)}\nAldıktan sonra kalan: {Gold(gold - cost)}\n\nSatın alınsın mı?", "Satın al", "Satın al")) return false;
        if (GoldOf(name) < cost) { Dialog("Bakiyen bu arada değişti. Yeniden dene.", "Altın yetmiyor"); return false; }
        playerBalances[name] = GoldOf(name) - cost; foreach (var x in list) { p.Owned.Add(x.Id); Record(name, new SyncOp { T = "al", Item = x.Id }); }
        SaveProfiles(); return true;
    }
    /// <summary>Tamamlanan koleksiyonların ödülünü bir kez verir.</summary>
    void CheckSets(string name)
    {
        var p = EnsureProfile(name);
        foreach (var set in MarketSets.Where(s => !p.ClaimedSets.Contains(s.Id) && s.Items.All(i => FindItem(i) is { } x && Owns(p, x))).ToList())
        {
            p.ClaimedSets.Add(set.Id); playerBalances[name] = GoldOf(name) + SetGold; SaveProfiles();
            Dialog($"{set.Name} tamamlandı.\n\n{Gold(SetGold)} kazandın.", "Koleksiyon ödülü");
        }
    }

    // ---- Sekmeler ----
    void RenderShowcase(StackPanel body, string name, PlayerProfile p)
    {
        int day = (DateTime.Today - new DateTime(2026, 1, 1)).Days; MarketItem Day(string kind, int min, int step) { var l = MarketCatalog.Where(x => x.Kind == kind && OnSale(x) && !x.NewYear && x.Price >= min).ToList(); return l[(day * step + 3) % l.Count]; }
        var a = Day("avatar", 800, 5); var f = Day("frame", 600, 7); var e = Day("effect", 500, 5);
        if (DateTime.UtcNow < NewYearEnd)
        {
            var ny = Plate("#8DFFB0", 20); ny.Margin = new Thickness(0, 0, 0, 20); ny.Background = new LinearGradientBrush(ColorFrom("#5A1530"), ColorFrom("#123F3A"), 20); var ns = new StackPanel(); ny.Child = ns; body.Children.Add(ny);
            ns.Children.Add(Head("Yılbaşı paketi", 26)); ns.Children.Add(MText($"15 Ocak'a kadar. Hepsini toplayan {Gold(SetGold)} ve çok oyunculuda YILBAŞI YILDIZI unvanını alır.", 15, "#E4EAFF", false, 3));
            var ng = new WrapPanel { Margin = new Thickness(0, 14, -12, -12) }; ns.Children.Add(ng); foreach (var id in MarketSets.First(s => s.Id == "yilbasi").Items) { var c = ItemCard(name, p, FindItem(id)!); c.Width = 205; ng.Children.Add(c); }
        }
        var hero = Plate("#FFCA4B", 0); hero.Margin = new Thickness(0, 0, 0, 20);
        var stage = Stage(e.Id, null, 290, false, 17); hero.Child = stage; var g = (Grid)stage.Child;
        var cols = new Grid { Margin = new Thickness(32, 0, 32, 0) }; cols.ColumnDefinitions.Add(new ColumnDefinition()); cols.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto }); g.Children.Add(cols);
        var info = new StackPanel { VerticalAlignment = VerticalAlignment.Center }; cols.Children.Add(info);
        info.Children.Add(MText("Günün vitrini", 14, "#7DF0DC", true)); info.Children.Add(MText(a.Name, 34, "#FFFFFF", true, 2)); info.Children.Add(MText($"{f.Name} çerçevesi ve {e.Name} efektiyle", 15, "#E4EAFF", false, 2));
        var buy = new WrapPanel { Margin = new Thickness(0, 14, 0, 0) }; info.Children.Add(buy);
        foreach (var (label, x) in new[] { ("Avatar", a), ("Çerçeve", f), ("Efekt", e) })
        {
            bool own = Owns(p, x); var row = new StackPanel { Orientation = Orientation.Horizontal }; var t = MText(label, 13, own ? "#FFFFFF" : "#2A1A02", true); t.Margin = new Thickness(0, 0, 8, 0); t.VerticalAlignment = VerticalAlignment.Center; row.Children.Add(t);
            row.Children.Add(own ? MText("Sende var", 13, "#FFFFFF", true) : GoldText(x.Price, 14, BrushFrom("#2A1A02")));
            var b = MarketButton(row, own ? "ok" : "gold", $"Vitrin {label}, {x.Name}"); b.Margin = new Thickness(0, 0, 8, 8); b.Click += (_, _) => { if (own || Buy(name, new[] { x })) Wear(name, x); }; buy.Children.Add(b);
        }
        var test = MarketButton("Üzerimde dene", "on"); test.HorizontalAlignment = HorizontalAlignment.Left; test.FontSize = 15; test.Padding = new Thickness(22, 10, 22, 10); test.Click += (_, _) => TryRoom(name, a.Id, f.Id, e.Id); info.Children.Add(test);
        var art = Portrait(a.Id, f.Id, 270, null, true); art.VerticalAlignment = VerticalAlignment.Center; Grid.SetColumn(art, 1); cols.Children.Add(art);
        body.Children.Add(hero);

        var afford = MarketCatalog.Where(x => x.Kind != "react" && OnSale(x) && !Owns(p, x) && x.Price <= GoldOf(name)).OrderByDescending(x => x.Price).Take(6).ToList();
        body.Children.Add(MText(afford.Count > 0 ? "Altınınla alabileceklerin" : "Sıradaki hedeflerin", 19, "#FFFFFF", true));
        var grid = new WrapPanel { Margin = new Thickness(0, 10, -12, 8) };
        foreach (var x in afford.Count > 0 ? afford : MarketCatalog.Where(x => x.Kind != "react" && OnSale(x) && !Owns(p, x)).OrderBy(x => x.Price).Take(6).ToList()) grid.Children.Add(ItemCard(name, p, x));
        body.Children.Add(grid);
        var how = Plate(); var hs = new StackPanel(); how.Child = hs; hs.Children.Add(MText("Altın nasıl kazanılır?", 17, "#FFFFFF", true));
        foreach (var t in new[] { "Tekli oyunu birinci bitir: 10, 20 ya da 30 altın.", "Çok oyunculu maçı bahissiz birinci bitir: 50 altın.", "Bahis koyup kazan: bahsinin 2,5 katı.", $"Bir koleksiyonu tamamla: {Gold(SetGold)}." }) hs.Children.Add(MText("•  " + t, 14, "#D6DEF6", false, 6));
        body.Children.Add(how);
    }

    void RenderSets(StackPanel body, string name, PlayerProfile p)
    {
        body.Children.Add(MText($"Bir koleksiyonun bütün parçalarını toplayan oyuncu {Gold(SetGold)} kazanır.", 15, "#D6DEF6"));
        var grid = new WrapPanel { Margin = new Thickness(0, 12, -14, 0) }; body.Children.Add(grid);
        foreach (var set in MarketSets.Where(s => s.Id != "yilbasi" || DateTime.UtcNow < NewYearEnd || s.Items.Any(p.Owned.Contains)).OrderBy(s => s.Id != "yilbasi"))
        {
            var parts = set.Items.Select(i => FindItem(i)!).ToList(); int have = parts.Count(x => Owns(p, x)); bool done = have == parts.Count;
            var card = Plate(done ? "#FFCA4B" : "#3A4A78"); card.Width = 438; card.Margin = new Thickness(0, 0, 14, 14); var s = new StackPanel(); card.Child = s;
            s.Children.Add(MText(set.Name, 18, "#FFFFFF", true)); s.Children.Add(MText(done ? "Tamamlandı, ödülün verildi" : $"{have} / {parts.Count} parça, kalan {Gold(parts.Where(x => !Owns(p, x)).Sum(x => x.Price))}", 13, done ? "#FFDD85" : "#C6D2F2", true, 3));
            var bar = new Grid { Height = 8, Margin = new Thickness(0, 10, 0, 10) }; bar.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(have, GridUnitType.Star) }); bar.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(parts.Count - have, GridUnitType.Star) });
            var under = new Border { Background = BrushFrom("#0B1230"), CornerRadius = new CornerRadius(4) }; Grid.SetColumnSpan(under, 2); bar.Children.Add(under); bar.Children.Add(new Border { Background = BrushFrom("#FFCA4B"), CornerRadius = new CornerRadius(4) }); s.Children.Add(bar);
            var row = new UniformGrid { Rows = 1, Columns = Math.Max(5, parts.Count), HorizontalAlignment = HorizontalAlignment.Left, Width = 402 }; s.Children.Add(row);
            foreach (var x in parts)
            {
                bool own = Owns(p, x); var cell = new StackPanel(); FrameworkElement pic = x.Kind == "effect" ? Stage(x.Id, null, 52, true, 12) : Portrait(x.Kind == "avatar" ? x.Id : p.AvatarId, x.Kind == "frame" ? x.Id : "fr00", 68, x.Kind == "frame" ? p.CustomAvatarPath : null);
                if (x.Kind == "effect") { pic.Width = 60; pic.Margin = new Thickness(0, 8, 0, 8); }
                pic.Opacity = own ? 1 : .55; cell.Children.Add(pic); var t = MText(x.Name, 11, own ? "#FFDD85" : "#C6D2F2", true); t.TextAlignment = TextAlignment.Center; cell.Children.Add(t);
                var b = MarketButton(cell, "plain", set.Name + ", " + x.Name); b.Background = Brushes.Transparent; b.BorderThickness = new Thickness(0); b.Padding = new Thickness(2); b.VerticalAlignment = VerticalAlignment.Top; b.Click += (_, _) => TryRoom(name, x.Id); row.Children.Add(b);
            }
            var tryAll = MarketButton("Koleksiyonu dene", "on", set.Name + ", dene"); tryAll.Margin = new Thickness(0, 10, 0, 0); tryAll.Click += (_, _) => TryRoom(name, set.Items); s.Children.Add(tryAll);
            grid.Children.Add(card);
        }
    }

    void RenderMine(StackPanel body, string name, PlayerProfile p)
    {
        foreach (var (kind, title) in new[] { ("avatar", "Avatarların"), ("frame", "Çerçevelerin"), ("effect", "Efektlerin") })
        {
            var list = MarketCatalog.Where(x => x.Kind == kind && Owns(p, x)).ToList(); body.Children.Add(MText($"{title} ({list.Count})", 19, "#FFFFFF", true, 4));
            var grid = new WrapPanel { Margin = new Thickness(0, 10, -12, 6) }; foreach (var x in list) grid.Children.Add(ItemCard(name, p, x)); body.Children.Add(grid);
        }
        body.Children.Add(MText("Jokerlerin ve ödüllerin", 19, "#FFFFFF", true, 4)); var bag = Plate(); bag.Margin = new Thickness(0, 10, 0, 0);
        bag.Child = MText(playerRewards.TryGetValue(name, out var r) && r.Count > 0 ? string.Join("     ", r.GroupBy(x => x).Select(x => $"{x.Key} × {x.Count()}")) : "Henüz jokerin yok. Jokerler sekmesinden alabilir ya da şampiyon çarkından kazanabilirsin.", 14, "#E4EAFF", true); body.Children.Add(bag);
    }

    static readonly Dictionary<string, string[]> ReactPacks = new()
    {
        ["tp01"] = new[] { "cilgin", "parti", "havali", "palyaco", "hayalet", "maymun" }, ["tp02"] = new[] { "ates", "bum", "ciglik", "beyin", "kizgin", "kuru" },
        ["tp03"] = new[] { "Yok artık!", "Az kaldı!", "Nasıl bildin?", "Bu soru benim!", "Kolaydı!", "Helal olsun!", "Hadi, hızlan!", "Şans işte!" }, ["tp04"] = new[] { "roket", "tac", "kupa", "ejderha", "gokkusagi", "simsek" }
    };
    void RenderReacts(StackPanel body, string name, PlayerProfile p)
    {
        body.Children.Add(MText("Tepkiler çok oyunculu odalarda herkesin ekranında, avatarının yanında çıkar. Paketi bir kez alırsın, hep kullanırsın. Üç tepki herkeste ücretsizdir.", 15, "#D6DEF6"));
        var grid = new WrapPanel { Margin = new Thickness(0, 12, -12, 0) }; body.Children.Add(grid);
        foreach (var x in MarketCatalog.Where(x => x.Kind == "react"))
        {
            bool own = Owns(p, x); var card = Plate(own ? "#FFCA4B" : "#3A4A78"); card.Width = 438; card.Margin = new Thickness(0, 0, 14, 14); var s = new StackPanel(); card.Child = s; s.Children.Add(MText(x.Name, 18, "#FFFFFF", true));
            var row = new WrapPanel { Margin = new Thickness(0, 10, 0, 4), MinHeight = 84 }; s.Children.Add(row);
            foreach (var k in ReactPacks[x.Id])
                if (Kozmetik("tepki-" + k) is { } src) { var im = new Image { Source = src, Width = 52, Height = 52, Margin = new Thickness(0, 0, 10, 6) }; RenderOptions.SetBitmapScalingMode(im, BitmapScalingMode.HighQuality); row.Children.Add(im); }
                else row.Children.Add(new Border { Background = Brushes.White, CornerRadius = new CornerRadius(11, 11, 11, 3), Padding = new Thickness(10, 4, 10, 5), Margin = new Thickness(0, 0, 8, 8), Child = MText(k, 13, "#1A1450", true) });
            var b = own ? MarketButton("Senin", "ok", x.Name + ", senin") : MarketButton(PriceRow(x), "gold", x.Name + ", " + Gold(x.Price) + ", satın al"); b.IsEnabled = !own; b.Click += (_, _) => { if (Buy(name, new[] { x })) { ShowMarket(); _ = Sync(name); } }; s.Children.Add(b); grid.Children.Add(card);
        }
    }

    void RenderJokers(StackPanel body, string name)
    {
        body.Children.Add(MText("Jokerler tek kullanımlıktır. Maçta sıran gelince soru ekranından kullanırsın.", 15, "#D6DEF6"));
        var grid = new WrapPanel { Margin = new Thickness(0, 12, -12, 0) }; body.Children.Add(grid);
        foreach (var j in MarketJokers)
        {
            int have = playerRewards.TryGetValue(name, out var l) ? l.Count(x => x == j.Reward) : 0;
            var card = Plate(); card.Width = 270; card.Margin = new Thickness(0, 0, 12, 12); var s = new StackPanel(); card.Child = s;
            s.Children.Add(MText(j.Name, 18, "#FFFFFF", true)); var about = MText(j.About, 13, "#D6DEF6", false, 4); about.MinHeight = 38; s.Children.Add(about); s.Children.Add(MText($"Sende {have} adet", 13, "#7DF0DC", true, 6));
            var b = MarketButton(PriceRow(new MarketItem("", j.Name, "", j.Price, "joker")), "gold", $"{j.Name}, {Gold(j.Price)}, satın al"); b.Margin = new Thickness(0, 10, 0, 0);
            b.Click += (_, _) =>
            {
                int gold = GoldOf(name);
                if (gold < j.Price) { Dialog($"{j.Name} için {Gold(j.Price - gold)} daha kazanman gerekiyor.", "Altın yetmiyor"); return; }
                if (!Dialog($"{j.Name}\n\nFiyat: {Gold(j.Price)}\nAldıktan sonra kalan: {Gold(gold - j.Price)}\n\nSatın alınsın mı?", "Satın al", "Satın al")) return;
                if (GoldOf(name) < j.Price) return; playerBalances[name] = GoldOf(name) - j.Price; RecordReward(name, "jal", j.Reward); if (!playerRewards.TryGetValue(name, out var bag)) playerRewards[name] = bag = new List<string>(); bag.Add(j.Reward);
                SavePlayerRewards(); SaveProfiles(); ShowMarket(); _ = Sync(name);
            };
            s.Children.Add(b); grid.Children.Add(card);
        }
    }

    // ---- Deneme Odası: kalıcı seçimi değiştirmez ----
    void TryRoom(string name, params string[] ids)
    {
        var p = EnsureProfile(name); string av = p.AvatarId, fr = p.FrameId, ef = p.EffectId; string? photo = p.CustomAvatarPath;
        foreach (var id in ids.Reverse()) switch (FindItem(id)?.Kind) { case "avatar": av = id; photo = null; break; case "frame": fr = id; break; case "effect": ef = id; break; }
        var dlg = new Window { Title = "Deneme Odası", Width = 920, Height = 600, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, ResizeMode = ResizeMode.NoResize, Background = BrushFrom("#0E1534"), ShowInTaskbar = false };
        void Draw()
        {
            var g = new Grid { Margin = new Thickness(20) }; g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1.25, GridUnitType.Star) }); g.ColumnDefinitions.Add(new ColumnDefinition());
            var who = new StackPanel(); who.Children.Add(Portrait(av, fr, 290, photo, true)); var nm = MText(name, 26, "#FFFFFF", true); nm.TextAlignment = TextAlignment.Center; nm.Effect = new DropShadowEffect { BlurRadius = 8, ShadowDepth = 1, Opacity = .9 }; who.Children.Add(nm);
            var stage = Stage(ef, who, double.NaN, false, 20); g.Children.Add(stage);
            var side = new StackPanel { Margin = new Thickness(20, 0, 0, 0) }; Grid.SetColumn(side, 1); g.Children.Add(side);
            side.Children.Add(MText("Deneme Odası", 24, "#FFFFFF", true)); side.Children.Add(MText("Burada denemek kullandığın eşyaları değiştirmez.", 13, "#C6D2F2", false, 2));
            foreach (var (kind, label) in new[] { ("avatar", "Avatar"), ("frame", "Çerçeve"), ("effect", "Efekt") })
            {
                var list = MarketCatalog.Where(x => x.Kind == kind && (OnSale(x) || x.Level > 0 || p.Owned.Contains(x.Id))).ToList(); string cur = kind == "avatar" ? av : kind == "frame" ? fr : ef; int i = list.FindIndex(x => x.Id == cur); var x = list[Math.Max(0, i)];
                var plate = Plate("#3A4A78", 10); plate.Margin = new Thickness(0, 12, 0, 0); var row = new DockPanel(); plate.Child = row;
                void Move(int d) { var n = list[((i < 0 ? 0 : i) + d + list.Count) % list.Count].Id; if (kind == "avatar") { av = n; photo = null; } else if (kind == "frame") fr = n; else ef = n; Draw(); }
                var prev = MarketButton("‹", "plain", "Önceki " + label); prev.FontSize = 20; prev.Padding = new Thickness(13, 2, 13, 5); prev.Click += (_, _) => Move(-1); DockPanel.SetDock(prev, Dock.Left); row.Children.Add(prev);
                var next = MarketButton("›", "plain", "Sonraki " + label); next.FontSize = 20; next.Padding = new Thickness(13, 2, 13, 5); next.Click += (_, _) => Move(1); DockPanel.SetDock(next, Dock.Right); row.Children.Add(next);
                var mid = new StackPanel { VerticalAlignment = VerticalAlignment.Center }; var t = MText(kind == "avatar" && photo != null ? "Kendi fotoğrafın" : x.Name, 15, "#FFFFFF", true); t.TextAlignment = TextAlignment.Center; mid.Children.Add(t);
                var st = MText(label + ", " + (Owns(p, x) ? "sende var" : x.Level > 0 ? $"{x.Level}. seviyede açılır" : Gold(x.Price)), 12, Owns(p, x) ? "#7DF0DC" : "#FFDD85", true); st.TextAlignment = TextAlignment.Center; mid.Children.Add(st); row.Children.Add(mid); side.Children.Add(plate);
            }
            var worn = new[] { av, fr, ef }.Select(i => FindItem(i)).OfType<MarketItem>().ToList(); var missing = worn.Where(x => !Owns(p, x)).ToList();
            var locked = missing.FirstOrDefault(x => x.Level > 0); var go = locked != null ? MarketButton($"{locked.Name} {locked.Level}. seviyede açılır", "plain") : missing.Count > 0 ? MarketButton($"Eksikleri al ve kullan: {Gold(missing.Sum(x => x.Price))}", "gold") : MarketButton("Bu görünümü kullan", "on");
            go.IsEnabled = locked == null; go.MinHeight = 48; go.FontSize = 15; go.Margin = new Thickness(0, 18, 0, 0);
            go.Click += (_, _) => { if (missing.Count > 0 && !Buy(name, missing)) return; foreach (var x in worn) if (x.Kind != "avatar" || photo == null) { if (!Wears(p, x)) RecordWear(name, x); SetWorn(p, x); } SaveProfiles(); dlg.Close(); ShowMarket(); _ = Sync(name); }; side.Children.Add(go);
            var close = MarketButton("Kapat", "plain"); close.IsCancel = true; close.Margin = new Thickness(0, 8, 0, 0); close.Click += (_, _) => dlg.Close(); side.Children.Add(close);
            dlg.Content = g;
        }
        Draw(); dlg.ShowDialog();
    }

    // ---- Maç ekranı ----
    void ShowActiveProfile(string name)
    {
        RemoveActiveProfile(); var p = EnsureProfile(name); var e = FindItem(p.EffectId); var glow = EffectLayer.GlowOf(p.EffectId) ?? "#8B7CFF";
        var stack = new StackPanel(); stack.Children.Add(Portrait(p.AvatarId, p.FrameId, 176, p.CustomAvatarPath, true));
        var n = MText(name, 18, "#FFFFFF", true); n.TextAlignment = TextAlignment.Center; stack.Children.Add(n);
        if (e is { Price: > 0 }) { var t = MText(e.Name + " efekti", 12, "#FFE19A", true, 2); t.TextAlignment = TextAlignment.Center; stack.Children.Add(t); }
        var stage = Stage(p.EffectId, stack, 252, false, 20); stage.BorderThickness = new Thickness(2); stage.BorderBrush = BrushFrom(glow);
        stage.Margin = new Thickness(0, 0, 0, 12); stage.IsHitTestVisible = false;
        if (matchSide == null) return; matchSide.Children.Insert(0, stage); activeProfileCard = stage;
    }
    void ApplyTurnCosmetics(string playerName)
    {
        if (questionStage == null || questionFx == null || questionGlow == null) return;
        var id = EnsureProfile(playerName).EffectId; var back = EffectLayer.BackOf(id); var glow = EffectLayer.GlowOf(id) ?? "#8B7CFF";
        questionFx.SetEffect(id);
        questionStage.Background = back == null ? new LinearGradientBrush(ColorFrom("#302B72"), ColorFrom("#155A86"), 35) : new LinearGradientBrush(ColorFrom(back), ColorFrom("#10162E"), 35);
        questionStage.BorderBrush = BrushFrom(glow); questionGlow.Background = BrushFrom(back ?? "#302B72");
        questionGlow.Effect = new DropShadowEffect { Color = ColorFrom(glow), BlurRadius = 30, ShadowDepth = 0, Opacity = .7 };
    }
}
