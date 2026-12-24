using System.Text.Json;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;
using System.Windows.Media.Animation;

namespace TahminArenasi;

public partial class MainWindow
{
    readonly string profilesPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "TahminArenasi", "player_profiles.json");
    readonly Dictionary<string, PlayerProfile> profiles = new(StringComparer.OrdinalIgnoreCase);
    Border? activeProfileCard;
    readonly record struct MarketItem(string Id, string Name, string Icon, int Price, string Kind, string Description);

    static readonly MarketItem[] MarketCatalog =
    {
        new("av00","Standart Avatar","🙂",0,"avatar","Ücretsiz başlangıç avatarı"), new("fr00","Standart Çerçeve","▫️",0,"frame","Ücretsiz başlangıç çerçevesi"), new("ef00","Efekt Yok","—",0,"effect","Standart görünüm"),
        new("av01","Kâşif","🧭",100,"avatar","Meraklı gezgin"), new("av02","Şampiyon","🏆",150,"avatar","Zafer ruhu"),
        new("av03","Tilki","🦊",200,"avatar","Kurnaz ve hızlı"), new("av04","Kurt","🐺",250,"avatar","Gece avcısı"),
        new("av05","Aslan","🦁",300,"avatar","Cesur lider"), new("av06","Panda","🐼",150,"avatar","Sakin güç"),
        new("av07","Robot","🤖",350,"avatar","Gelecekten geldi"), new("av08","Astronot","👨‍🚀",400,"avatar","Uzay kaşifi"),
        new("av09","Ninja","🥷",450,"avatar","Sessiz hamle"), new("av10","Büyücü","🧙",500,"avatar","Gizemli zihin"),
        new("av11","Ejder","🐉",650,"avatar","Efsanevi güç"), new("av12","Korsan","🏴‍☠️",300,"avatar","Hazine avcısı"),
        new("av13","Penguen","🐧",120,"avatar","Buz gibi sakin"), new("av14","Kaplan","🐯",450,"avatar","Keskin odak"),
        new("av15","Baykuş","🦉",250,"avatar","Bilge oyuncu"), new("av16","Ahtapot","🐙",550,"avatar","Çok yönlü"),
        new("av17","Uzaylı","👽",600,"avatar","Başka dünyadan"), new("av18","Şövalye","🛡️",700,"avatar","Onurlu savaşçı"),
        new("av19","Anka","🔥",900,"avatar","Küllerinden doğar"), new("av20","Kristal","💎",1100,"avatar","Nadir parıltı"),
        new("fr01","Alev Çemberi","🔥",300,"frame","Kor gibi parlayan"), new("fr02","Buz Kristali","❄️",350,"frame","Soğuk mavi ışık"),
        new("fr03","Yıldırım","⚡",400,"frame","Enerji halkası"), new("fr04","Örümcek Ağı","🕸️",450,"frame","Ağ dokulu çerçeve"),
        new("fr05","Elmas","💎",600,"frame","Keskin kristal"), new("fr06","Altın","👑",750,"frame","Altın işlemeli"),
        new("fr07","Gümüş","🌙",250,"frame","Ay ışığı"), new("fr08","Zümrüt","💚",500,"frame","Yeşil taşlar"),
        new("fr09","Galaksi","🌌",800,"frame","Yıldız tozu"), new("fr10","Neon","💠",550,"frame","Elektrik mavisi"),
        new("fr11","Lav","🌋",650,"frame","Volkanik parıltı"), new("fr12","Okyanus","🌊",300,"frame","Dalga desenli"),
        new("fr13","Gökkuşağı","🌈",500,"frame","Renk geçişli"), new("fr14","Gölge","🌑",450,"frame","Karanlık aura"),
        new("fr15","Çiçek","🌸",250,"frame","Bahar motifli"), new("fr16","Mekanik","⚙️",700,"frame","Metal dişliler"),
        new("fr17","Rün","🔮",850,"frame","Kadim semboller"), new("fr18","Güneş","☀️",600,"frame","Işıltılı halka"),
        new("fr19","Kutup","🧊",900,"frame","Buzlu kenarlar"), new("fr20","Efsane","✨",1250,"frame","Özel ışık efekti"),
        new("ef01","Alev Efekti","🔥",500,"effect","Sıranda alev parıltısı"), new("ef02","Buz Efekti","❄️",550,"effect","Buz kristali parıltısı"),
        new("ef03","Şimşek Efekti","⚡",650,"effect","Elektrik kıvılcımları"), new("ef04","Ağ Efekti","🕸️",700,"effect","Örümcek ağı parıltısı"),
        new("ef05","Elmas Efekti","💎",1000,"effect","Kristal parıltıları"), new("ef06","Galaksi Efekti","🌌",1500,"effect","Yıldızlı aura")
    };

    void LoadProfiles()
    {
        try
        {
            if (File.Exists(profilesPath))
            {
                var loaded = JsonSerializer.Deserialize<Dictionary<string, PlayerProfile>>(File.ReadAllText(profilesPath));
                if (loaded != null) foreach (var pair in loaded) profiles[NormalizePlayerName(pair.Key)] = pair.Value;
            }
        }
        catch { profiles.Clear(); }
        foreach (var name in previousPlayerNames) EnsureProfile(name);
        SaveProfiles();
    }

    PlayerProfile EnsureProfile(string name)
    {
        name = NormalizePlayerName(name);
        if (!profiles.TryGetValue(name, out var profile))
        {
            profile = new PlayerProfile();
            profile.Owned.Add("av00"); profile.Owned.Add("fr00"); profile.Owned.Add("ef00");
            profiles[name] = profile;
            if (!playerBalances.ContainsKey(name)) playerBalances[name] = 200;
        }
        return profile;
    }

    void SaveProfiles()
    {
        try
        {
            Directory.CreateDirectory(dataDir);
            var temp = profilesPath + ".tmp";
            File.WriteAllText(temp, JsonSerializer.Serialize(profiles, new JsonSerializerOptions { WriteIndented = true }));
            File.Move(temp, profilesPath, true);
            SaveEconomy();
        }
        catch (Exception ex) { MessageBox.Show("Oyuncu profilleri kaydedilemedi: " + ex.Message); }
    }

    void RenderSetupPlayers(StackPanel host)
    {
        foreach (var name in previousPlayerNames) EnsureProfile(name);
        var panel = Card();
        panel.Margin = new Thickness(0, 0, 0, 16);
        panel.Padding = new Thickness(16);
        var stack = new StackPanel();
        panel.Child = stack;
        var heading = new Grid();
        heading.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        heading.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        heading.Children.Add(Text("OYUNCU PROFİLLERİ  ·  BAKİYE SIRALAMASI", 14, Accent, true));
        var add = ActionButton("+ OYUNCU EKLE", true);
        add.Height = 32; add.FontSize = 10;
        Grid.SetColumn(add, 1); heading.Children.Add(add);
        stack.Children.Add(heading);
        add.Click += (s, e) =>
        {
            var input = InputBox(""); input.Width = 240;
            var dlg = new Window { Title = "Yeni oyuncu", Width = 330, Height = 170, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, Background = Bg, Content = new StackPanel { Margin = new Thickness(18), Children = { Text("OYUNCU ADI", 11, Accent, true), input } } };
            var ok = ActionButton("EKLE", true); ok.Margin = new Thickness(0, 8, 0, 0); ((StackPanel)dlg.Content).Children.Add(ok); ok.Click += (_, _) => dlg.DialogResult = true;
            if (dlg.ShowDialog() != true) return;
            var name = NormalizePlayerName(input.Text);
            if (string.IsNullOrWhiteSpace(name)) return;
            if (!previousPlayerNames.Contains(name, StringComparer.OrdinalIgnoreCase)) { previousPlayerNames.Add(name); previousPlayerNames = previousPlayerNames.OrderBy(x => x).ToList(); SavePlayerNames(); }
            EnsureProfile(name); SaveProfiles(); ShowSetup();
        };
        var ordered = previousPlayerNames.OrderByDescending(n => playerBalances.TryGetValue(n, out var b) ? b : 200).ThenBy(n => n).ToList();
        if (ordered.Count == 0) stack.Children.Add(Text("Henüz kayıtlı oyuncu yok. İlk oyuncunu ekleyebilirsin.", 12, Muted, false));
        foreach (var name in ordered)
        {
            var row = new Grid { Margin = new Thickness(0, 7, 0, 0) };
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(42) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
            var profile = EnsureProfile(name);
            var avatar = Text(profile.AvatarIcon, 23, TextMain, true); Grid.SetColumn(avatar, 0); row.Children.Add(avatar);
            var nameText = Text(name + "   ·   " + (playerBalances.TryGetValue(name, out var bal) ? bal : 200).ToString("N0") + " TL", 13, TextMain, true);
            Grid.SetColumn(nameText, 1); row.Children.Add(nameText);
            var edit = ActionButton("PROFİLİ AÇ  ›", false); edit.Height = 30; edit.FontSize = 10; Grid.SetColumn(edit, 2); row.Children.Add(edit);
            edit.Click += (s, e) => ShowPlayerProfile(name);
            stack.Children.Add(row);
        }
        host.Children.Insert(1, panel);
    }

    void ShowPlayerProfile(string name)
    {
        var p = EnsureProfile(name);
        var dlg = new Window { Title = name + " · Oyuncu profili", Width = 470, Height = 540, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, Background = Bg, ResizeMode = ResizeMode.NoResize };
        var root = new StackPanel { Margin = new Thickness(22) };
        root.Children.Add(Text(p.AvatarIcon + "  " + name, 23, TextMain, true));
        root.Children.Add(Text("Sahip olduğun ürünleri seçerek kuşanabilirsin. Satın aldıkların kalıcıdır.", 12, Muted, false));
        ComboBox Picker(string kind, string selected)
        {
            var items = MarketCatalog.Where(x => x.Kind == kind && (p.Owned.Contains(x.Id) || x.Id == selected)).ToList();
            return new ComboBox { ItemsSource = items, DisplayMemberPath = "Name", SelectedValuePath = "Id", SelectedValue = selected, Height = 36, Margin = new Thickness(0, 5, 0, 10), Background = Panel, Foreground = TextMain };
        }
        root.Children.Add(Label("PROFİL RESMİ")); var avatar = Picker("avatar", p.AvatarId); root.Children.Add(avatar);
        root.Children.Add(Label("ÇERÇEVE")); var frame = Picker("frame", p.FrameId); root.Children.Add(frame);
        root.Children.Add(Label("SIRA EFEKTİ")); var effect = Picker("effect", p.EffectId); root.Children.Add(effect);
        root.Children.Add(Text("Sahip olunan ürün sayısı: " + p.Owned.Count, 12, Accent, true));
        var save = ActionButton("DEĞİŞİKLİKLERİ KAYDET", true); save.Margin = new Thickness(0, 12, 0, 0); root.Children.Add(save);
        save.Click += (s, e) =>
        {
            if (avatar.SelectedValue is string a) p.AvatarId = a;
            if (frame.SelectedValue is string f) p.FrameId = f;
            if (effect.SelectedValue is string ef) p.EffectId = ef;
            p.AvatarIcon = MarketCatalog.FirstOrDefault(x => x.Id == p.AvatarId).Icon ?? "🙂";
            SaveProfiles(); dlg.DialogResult = true;
        };
        dlg.Content = root;
        if (dlg.ShowDialog() == true) ShowSetup();
    }

    FrameworkElement BuildCosmeticPreview(MarketItem item)
    {
        var accent = item.Kind switch
        {
            "avatar" => item.Id switch { "av02" or "av05" or "av18" => "#E9B94F", "av04" => "#75DDFB", "av10" or "av17" => "#B58BFF", "av19" => "#FF713D", _ => "#4DA9FF" },
            "frame" => item.Id switch { "fr01" or "fr11" => "#FF713D", "fr02" or "fr19" => "#75DDFB", "fr03" or "fr10" => "#5A9BFF", "fr06" or "fr18" => "#F5D64E", "fr08" or "fr15" => "#67D69A", "fr09" or "fr17" or "fr20" => "#B58BFF", _ => "#E9A7FF" },
            _ => item.Id switch { "ef01" => "#FF713D", "ef02" => "#75DDFB", "ef03" => "#F5D64E", "ef05" => "#8BDFFF", _ => "#B58BFF" }
        };
        var shell = new Border
        {
            Height = 112, CornerRadius = new CornerRadius(12),
            Background = new LinearGradientBrush(ColorFrom("#24395D"), ColorFrom("#101A2D"), 35),
            Margin = new Thickness(0, 0, 0, 9), ClipToBounds = true
        };
        var canvas = new Grid();
        shell.Child = canvas;
        var glow = new Border
        {
            Width = 82, Height = 82, CornerRadius = new CornerRadius(41),
            BorderThickness = new Thickness(item.Kind == "frame" ? 7 : 2),
            BorderBrush = new LinearGradientBrush(ColorFrom(accent), ColorFrom("#FFFFFF"), 35),
            Background = item.Kind == "frame" ? Brushes.Transparent : new RadialGradientBrush(ColorFrom(accent), ColorFrom("#111A2B")),
            HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center
        };
        canvas.Children.Add(glow);
        var inner = new Border
        {
            Width = item.Kind == "frame" ? 58 : 68, Height = item.Kind == "frame" ? 58 : 68,
            CornerRadius = new CornerRadius(40),
            BorderThickness = new Thickness(item.Kind == "frame" ? 2 : 0),
            BorderBrush = new SolidColorBrush(ColorFrom(accent)),
            Background = item.Kind == "frame" ? new SolidColorBrush(Color.FromArgb(0, 0, 0, 0)) : new SolidColorBrush(Color.FromArgb(90, 255, 255, 255)),
            HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center,
            Child = new TextBlock { Text = item.Icon, FontSize = item.Kind == "avatar" ? 39 : 29, Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center, Effect = new System.Windows.Media.Effects.DropShadowEffect { Color = ColorFrom(accent), BlurRadius = 16, ShadowDepth = 0, Opacity = 0.9 } }
        };
        canvas.Children.Add(inner);
        if (item.Kind == "frame")
        {
            var crown = new TextBlock { Text = "✦", FontSize = 22, Foreground = new SolidColorBrush(ColorFrom(accent)), HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 2, 0, 0) };
            canvas.Children.Add(crown);
        }
        var pulse = new DoubleAnimation(0.72, 1.0, TimeSpan.FromMilliseconds(1150)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever };
        glow.BeginAnimation(OpacityProperty, pulse);
        return shell;
    }

    void ShowMarket()
    {
        var page = new StackPanel { Margin = new Thickness(24, 18, 24, 24) };
        page.Children.Add(Header());
        page.Children.Add(TitleBlock("OYUNCU KOZMETİKLERİ", "TAHMİN MARKET", "Avatarını, çerçeveni ve sıra efektini keşfet. Satın aldıkların kalıcıdır."));

        var top = new Grid { Margin = new Thickness(0, 0, 0, 14) };
        top.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        top.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        top.Children.Add(Text("ALIŞVERİŞ YAPAN OYUNCU", 11, Accent, true));
        var playerBox = new ComboBox { ItemsSource = previousPlayerNames.ToList(), SelectedIndex = previousPlayerNames.Count > 0 ? 0 : -1, Height = 38, Width = 210, Background = Panel, Foreground = TextMain, FontSize = 13, VerticalContentAlignment = VerticalAlignment.Center };
        Grid.SetColumn(playerBox, 1); top.Children.Add(playerBox); page.Children.Add(top);

        var balanceCard = Card();
        balanceCard.Padding = new Thickness(14, 10, 14, 10);
        balanceCard.Margin = new Thickness(0, 0, 0, 14);
        var balanceText = Text("BAKİYE: —", 15, BrushFrom(darkTheme ? "#F3D27A" : "#806000"), true);
        balanceCard.Child = balanceText; page.Children.Add(balanceCard);

        var categories = new[] { ("avatar", "AVATAR"), ("frame", "ÇERÇEVE"), ("effect", "EFEKT") };
        var tabs = new Grid { HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 0, 0, 14) };
        for (int i = 0; i < 3; i++) tabs.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        var listHost = new WrapPanel { HorizontalAlignment = HorizontalAlignment.Center };
        var scroller = new ScrollViewer { Content = listHost, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled, MinHeight = 260, MaxHeight = 520 };
        var selectedKind = "avatar";
        void Refresh()
        {
            listHost.Children.Clear();
            if (playerBox.SelectedItem is not string name) { balanceText.Text = "ÖNCE OYUNCU EKLE"; return; }
            var profile = EnsureProfile(name);
            balanceText.Text = "KULLANILABİLİR BAKİYE  ·  " + (playerBalances.TryGetValue(name, out var b) ? b : 200).ToString("N0") + " TL";
            foreach (var item in MarketCatalog.Where(x => x.Kind == selectedKind))
            {
                bool owned = profile.Owned.Contains(item.Id);
                bool equipped = item.Kind == "avatar" ? item.Id == profile.AvatarId : item.Kind == "frame" ? item.Id == profile.FrameId : item.Id == profile.EffectId;
                var card = new Border
                {
                    Width = 205, Background = BrushFrom(darkTheme ? "#101A2C" : "#FFFFFF"),
                    BorderBrush = BrushFrom(equipped ? "#8B7CFF" : (darkTheme ? "#465574" : "#AAB5C8")),
                    BorderThickness = new Thickness(equipped ? 2 : 1), CornerRadius = new CornerRadius(13),
                    Padding = new Thickness(12), Margin = new Thickness(0, 0, 10, 10)
                };
                var content = new StackPanel(); card.Child = content;
                content.Children.Add(BuildCosmeticPreview(item));
                content.Children.Add(Text(item.Name, 13, TextMain, true));
                content.Children.Add(Text(item.Description, 10, Muted, false));
                content.Children.Add(Text(item.Price == 0 ? "ÜCRETSİZ" : item.Price.ToString("N0") + " TL", 12, BrushFrom(darkTheme ? "#F3D27A" : "#806000"), true));
                var action = ActionButton(equipped ? "KUŞANILDI" : owned ? "KUŞAN" : "SATIN AL", true);
                action.Height = 36; action.FontSize = 10; action.Margin = new Thickness(0, 7, 0, 0);
                action.IsEnabled = !equipped;
                action.Background = equipped ? BrushFrom("#16865D") : Accent;
                action.BorderBrush = action.Background;
                action.Foreground = Brushes.White;
                content.Children.Add(action);
                action.Click += (s, e) =>
                {
                    if (!owned)
                    {
                        int balance = playerBalances.TryGetValue(name, out var current) ? current : 200;
                        if (balance < item.Price) { MessageBox.Show("Bu ürün için yeterli sanal paran yok.", "Tahmin Market", MessageBoxButton.OK, MessageBoxImage.Information); return; }
                        playerBalances[name] = balance - item.Price;
                        profile.Owned.Add(item.Id);
                    }
                    if (item.Kind == "avatar") { profile.AvatarId = item.Id; profile.AvatarIcon = item.Icon; }
                    else if (item.Kind == "frame") profile.FrameId = item.Id;
                    else profile.EffectId = item.Id;
                    SaveProfiles(); Refresh();
                };
                listHost.Children.Add(card);
            }
        }
        void SelectCategory(string kind)
        {
            selectedKind = kind;
            for (int i = 0; i < 3; i++)
            {
                var button = (Button)tabs.Children[i];
                bool selected = categories[i].Item1 == selectedKind;
                button.Background = selected ? Accent : Panel;
                button.BorderBrush = selected ? Accent : BrushFrom(darkTheme ? "#53617C" : "#AAB5C8");
                button.Foreground = selected ? Brushes.White : TextMain;
                button.FontWeight = FontWeights.Bold;
            }
            Refresh();
        }
        for (int i = 0; i < categories.Length; i++)
        {
            int index = i;
            var button = ActionButton(categories[i].Item2, false);
            button.Width = 148; button.Height = 46;
            button.Margin = new Thickness(i == 0 ? 0 : 7, 0, i == 2 ? 0 : 7, 0);
            button.FontSize = 12; button.FontWeight = FontWeights.Bold;
            Grid.SetColumn(button, i); tabs.Children.Add(button);
            button.Click += (s, e) => SelectCategory(categories[index].Item1);
        }
        page.Children.Add(tabs);
        page.Children.Add(scroller);
        var back = ActionButton("← ANA MENÜ", false);
        back.HorizontalAlignment = HorizontalAlignment.Left; back.Margin = new Thickness(0, 14, 0, 0);
        back.Click += (s, e) => ShowSetup(); page.Children.Add(back);
        playerBox.SelectionChanged += (s, e) => Refresh();
        Root.Children.Clear();
        Root.Children.Add(new ScrollViewer { Content = page, VerticalScrollBarVisibility = ScrollBarVisibility.Auto, HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled, CanContentScroll = true });
        SelectCategory("avatar");
    }

    void ShowActiveProfile(string name)
    {
        RemoveActiveProfile();
        var p = EnsureProfile(name);
        var avatarItem = MarketCatalog.FirstOrDefault(x => x.Id == p.AvatarId);
        var frameItem = MarketCatalog.FirstOrDefault(x => x.Id == p.FrameId);
        var effectItem = MarketCatalog.FirstOrDefault(x => x.Id == p.EffectId);
        var panel = new Border
        {
            Width = 220, Padding = new Thickness(12), CornerRadius = new CornerRadius(18),
            BorderThickness = new Thickness(2), BorderBrush = BrushFrom(darkTheme ? "#8B7CFF" : "#6554D9"),
            Background = new SolidColorBrush(Color.FromArgb(242, 18, 29, 49)),
            HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Bottom,
            Margin = new Thickness(0, 0, 24, 24), IsHitTestVisible = false
        };
        var stack = new StackPanel();
        var preview = new Grid { Height = 112 };
        preview.Children.Add(BuildCosmeticPreview(avatarItem));
        var frameRing = BuildCosmeticPreview(frameItem);
        frameRing.Margin = new Thickness(48, 0, 48, 0);
        preview.Children.Add(frameRing);
        stack.Children.Add(preview);
        stack.Children.Add(Text(name, 17, Brushes.White, true));
        stack.Children.Add(Text(effectItem.Icon + "  " + effectItem.Name.ToUpperInvariant(), 10, BrushFrom("#FFE19A"), true));
        panel.Child = stack;
        Root.Children.Add(panel); activeProfileCard = panel;
        var pulse = new DoubleAnimation(0.84, 1.0, TimeSpan.FromMilliseconds(900)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever };
        panel.BeginAnimation(OpacityProperty, pulse);
    }

    string FrameColor(string id) => id switch { "fr01" => "#FF713D", "fr02" => "#75DDFB", "fr03" => "#F5D64E", "fr05" => "#78E8FF", "fr06" => "#E9B94F", "fr09" => "#9D7CFF", "fr11" => "#E65C38", "fr20" => "#E9A7FF", _ => "#8B7CFF" };
    void RemoveActiveProfile()
    {
        if (activeProfileCard != null) { activeProfileCard.BeginAnimation(OpacityProperty, null); Root.Children.Remove(activeProfileCard); activeProfileCard = null; }
    }

    class PlayerProfile
    {
        public string AvatarId { get; set; } = "av00";
        public string FrameId { get; set; } = "fr00";
        public string EffectId { get; set; } = "ef00";
        public string AvatarIcon { get; set; } = "🙂";
        public HashSet<string> Owned { get; set; } = new(StringComparer.OrdinalIgnoreCase);
    }
}
