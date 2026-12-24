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

    void ShowMarket()
    {
        // Tek bir ana kaydırma alanı: pencere boyutu ne olursa olsun alt menüye erişilebilir.
        var page = new StackPanel { Margin = new Thickness(26, 20, 26, 26) };
        page.Children.Add(Header());
        page.Children.Add(TitleBlock("OYUNCU KOZMETİKLERİ", "TAHMİN MARKET", "Avatarını, profil çerçeveni ve sıra efektini ayrı ayrı seç. Satın aldıkların hesabında kalıcıdır."));

        var backTop = ActionButton("← ANA MENÜ", false);
        backTop.HorizontalAlignment = HorizontalAlignment.Left;
        backTop.Margin = new Thickness(0, 0, 0, 14);
        backTop.Click += (s, e) => ShowSetup();
        page.Children.Add(backTop);

        var controls = new Grid { Margin = new Thickness(0, 0, 0, 16) };
        controls.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        controls.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
        controls.Children.Add(Text("ALIŞVERİŞ YAPAN OYUNCU", 11, Accent, true));
        var playerBox = new ComboBox { ItemsSource = previousPlayerNames.ToList(), SelectedIndex = previousPlayerNames.Count > 0 ? 0 : -1, Height = 40, Width = 260, Background = Panel, Foreground = TextMain, FontSize = 14, VerticalContentAlignment = VerticalAlignment.Center };
        Grid.SetColumn(playerBox, 1); controls.Children.Add(playerBox);
        page.Children.Add(controls);

        var balanceCard = Card();
        balanceCard.Padding = new Thickness(16, 12, 16, 12);
        balanceCard.Margin = new Thickness(0, 0, 0, 18);
        var balanceText = Text("BAKİYE: —", 16, BrushFrom("#E7C77A"), true);
        balanceCard.Child = balanceText;
        page.Children.Add(balanceCard);

        var columns = new Grid();
        for (int i = 0; i < 3; i++)
            columns.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
        var groups = new[] { ("avatar", "AVATARLAR", "Oyuncu kimliğini seç"), ("frame", "ÇERÇEVELER", "Profiline özel görünüm"), ("effect", "SIRA EFEKTLERİ", "Sıra sende olduğunda") };
        for (int i = 0; i < groups.Length; i++)
        {
            var section = new Border { Background = Panel, BorderBrush = BrushFrom("#34415E"), BorderThickness = new Thickness(1), CornerRadius = new CornerRadius(16), Padding = new Thickness(12), Margin = new Thickness(i == 0 ? 0 : 7, 0, i == 2 ? 0 : 7, 12), VerticalAlignment = VerticalAlignment.Top };
            var sectionStack = new StackPanel();
            section.Child = sectionStack;
            sectionStack.Children.Add(Text(groups[i].Item2, 15, Accent, true));
            sectionStack.Children.Add(Text(groups[i].Item3, 10, Muted, false));
            var list = new StackPanel { Margin = new Thickness(0, 8, 0, 0) };
            sectionStack.Children.Add(list);
            Grid.SetColumn(section, i);
            columns.Children.Add(section);
            // Listeyi Refresh içinde doldurmak için kategori panelini sakla.
            section.Tag = list;
        }
        page.Children.Add(columns);

        var backBottom = ActionButton("← ANA MENÜYE DÖN", false);
        backBottom.Margin = new Thickness(0, 8, 0, 0);
        backBottom.Click += (s, e) => ShowSetup();
        page.Children.Add(backBottom);

        void Refresh()
        {
            foreach (var g in groups)
                ((StackPanel)((Border)columns.Children[Array.IndexOf(groups, g)]).Tag).Children.Clear();

            if (playerBox.SelectedItem is not string name)
            {
                balanceText.Text = "Önce oyuncu ekle.";
                return;
            }

            var profile = EnsureProfile(name);
            balanceText.Text = "KULLANILABİLİR BAKİYE   ·   " + (playerBalances.TryGetValue(name, out var b) ? b : 200).ToString("N0") + " TL";

            for (int i = 0; i < groups.Length; i++)
            {
                var list = (StackPanel)((Border)columns.Children[i]).Tag;
                foreach (var item in MarketCatalog.Where(x => x.Kind == groups[i].Item1))
                {
                    bool owned = profile.Owned.Contains(item.Id);
                    bool equipped = item.Id == profile.AvatarId || item.Id == profile.FrameId || item.Id == profile.EffectId;
                    var card = new Border
                    {
                        Background = BrushFrom(darkTheme ? "#101A2C" : "#F7F8FC"),
                        BorderBrush = BrushFrom(equipped ? "#8B7CFF" : "#34415E"),
                        BorderThickness = new Thickness(equipped ? 2 : 1),
                        CornerRadius = new CornerRadius(12),
                        Padding = new Thickness(11),
                        Margin = new Thickness(0, 0, 0, 9)
                    };
                    var content = new StackPanel();
                    card.Child = content;
                    var top = new Grid();
                    top.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(42) });
                    top.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                    var icon = new Border { Width = 36, Height = 36, CornerRadius = new CornerRadius(10), Background = BrushFrom("#202D48"), Child = Text(item.Icon, 20, TextMain, true), VerticalAlignment = VerticalAlignment.Top };
                    Grid.SetColumn(icon, 0); top.Children.Add(icon);
                    var title = new StackPanel();
                    title.Children.Add(Text(item.Name, 12, TextMain, true));
                    title.Children.Add(Text(item.Description, 9, Muted, false));
                    Grid.SetColumn(title, 1); top.Children.Add(title);
                    content.Children.Add(top);
                    var priceRow = new Grid { Margin = new Thickness(0, 9, 0, 0) };
                    priceRow.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
                    priceRow.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto });
                    var price = Text(item.Price == 0 ? "ÜCRETSİZ" : item.Price.ToString("N0") + " TL", 11, BrushFrom("#E7C77A"), true);
                    priceRow.Children.Add(price);
                    if (equipped)
                    {
                        var state = Text("KUŞANILDI", 9, Accent, true); Grid.SetColumn(state, 1); priceRow.Children.Add(state);
                    }
                    else if (owned)
                    {
                        var state = Text("SAHİPSİN", 9, BrushFrom("#63C7A3"), true); Grid.SetColumn(state, 1); priceRow.Children.Add(state);
                    }
                    content.Children.Add(priceRow);
                    var action = ActionButton(equipped ? "KULLANILIYOR" : owned ? "KUŞAN" : "SATIN AL", !equipped);
                    action.Height = 32; action.FontSize = 10; action.Margin = new Thickness(0, 9, 0, 0);
                    action.IsEnabled = !equipped;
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
                        SaveProfiles();
                        Refresh();
                    };
                    list.Children.Add(card);
                }
            }
        }

        playerBox.SelectionChanged += (s, e) => Refresh();
        Root.Children.Clear();
        Root.Children.Add(new ScrollViewer
        {
            Content = page,
            VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled,
            CanContentScroll = true
        });
        Refresh();
    }

    void ShowActiveProfile(string name)
    {
        RemoveActiveProfile();
        var p = EnsureProfile(name);
        var frame = MarketCatalog.FirstOrDefault(x => x.Id == p.FrameId);
        var effect = MarketCatalog.FirstOrDefault(x => x.Id == p.EffectId);
        var border = new Border { Width = 205, Padding = new Thickness(12), CornerRadius = new CornerRadius(16), BorderThickness = new Thickness(3), BorderBrush = BrushFrom(p.FrameId == "fr00" ? "#8795AD" : FrameColor(p.FrameId)), Background = new SolidColorBrush(Color.FromArgb(238, 18, 29, 49)), HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Bottom, Margin = new Thickness(0, 0, 24, 24), IsHitTestVisible = false };
        var stack = new StackPanel();
        stack.Children.Add(Text(p.AvatarIcon + "  " + name, 18, TextMain, true));
        stack.Children.Add(Text(effect.Id == null ? "SIRASI SENDE" : effect.Icon + "  " + effect.Name.ToUpperInvariant(), 10, BrushFrom("#FFE19A"), true));
        border.Child = stack;
        Root.Children.Add(border); activeProfileCard = border;
        var pulse = new DoubleAnimation(0.72, 1.0, TimeSpan.FromMilliseconds(850)) { AutoReverse = true, RepeatBehavior = RepeatBehavior.Forever };
        border.BeginAnimation(OpacityProperty, pulse);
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
