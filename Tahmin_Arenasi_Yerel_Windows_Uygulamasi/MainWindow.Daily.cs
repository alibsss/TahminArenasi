using System.Net.Http;
using System.Windows;
using System.Windows.Automation;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Media;

namespace TahminArenasi;

/// <summary>Seviye, günlük görevler, giriş ödülü ve arkadaş karnesi. Hepsi ortak hesaptan gelir; burada yalnızca gösterilir ve ödül istenir.</summary>
public partial class MainWindow
{
    readonly Dictionary<string, Account> accounts = new(StringComparer.OrdinalIgnoreCase); DateTime accountAt;
    static readonly string[] LevelColors = { "#5B66E8", "#C0703A", "#3F86C8", "#D9971F", "#6F5CE6", "#FF5C7E" };

    /// <summary>Görevlerin durumu; değişince giriş ekranı yenilenir.</summary>
    string DayKey(string name) => accounts.TryGetValue(name, out var a) && a.Gun is { } g ? string.Join(",", g.Gorev.Select(x => x.Id + x.V + x.Al)) + g.Hep.Al + g.Giris.Al + a.Puan?.Cur + a.Lig?.P + a.Gunluk?.I + a.Gunluk?.Bitti : "";
    Border LevelBadge(int level, double size = 21) => new() { MinWidth = size, Height = size, CornerRadius = new CornerRadius(size * .3, size * .3, size * .5, size * .5), Background = BrushFrom(LevelColors[Math.Min(5, level / 10)]), Padding = new Thickness(size * .2, 0, size * .2, 0), VerticalAlignment = VerticalAlignment.Center,
        Child = new TextBlock { Text = level.ToString(), FontSize = size * .56, FontWeight = FontWeights.Bold, Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Center } };
    StackPanel NameLevel(string name, int level)
    {
        var r = new StackPanel { Orientation = Orientation.Horizontal }; r.Children.Add(MText(name, 15, "#FFFFFF", true));
        if (level > 0) { var b = LevelBadge(level); b.Margin = new Thickness(7, 0, 0, 0); AutomationProperties.SetName(b, "Seviye " + level); r.Children.Add(b); }
        return r;
    }
    static Grid Bar(double part, string color, double height = 8)
    {
        var g = new Grid { Height = height }; g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(Math.Clamp(part, 0, 1), GridUnitType.Star) }); g.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1 - Math.Clamp(part, 0, 1), GridUnitType.Star) });
        var back = new Border { Background = new SolidColorBrush(Color.FromArgb(46, 255, 255, 255)), CornerRadius = new CornerRadius(height / 2) }; Grid.SetColumnSpan(back, 2); g.Children.Add(back);
        g.Children.Add(new Border { Background = (Brush)new BrushConverter().ConvertFromString(color)!, CornerRadius = new CornerRadius(height / 2) }); return g;
    }
    FrameworkElement? LevelBar(string name)
    {
        if (!accounts.TryGetValue(name, out var a) || a.Puan is not { } l) return null;
        var d = new DockPanel { Margin = new Thickness(0, 14, 0, 0) }; d.Children.Add(LevelBadge(l.L, 46));
        var s = new StackPanel { Margin = new Thickness(14, 0, 0, 0) }; s.Children.Add(MText("Seviye " + l.L, 16, "#FFFFFF", true)); var b = Bar(l.Need == 0 ? 1 : (double)l.Cur / l.Need, "#2EE6D0"); b.Margin = new Thickness(0, 6, 0, 5); s.Children.Add(b);
        var next = MarketCatalog.FirstOrDefault(x => x.Level > l.L);
        s.Children.Add(MText(l.Need == 0 ? "En yüksek seviyedesin." : $"{l.Cur} / {l.Need} puan. Sonraki seviye 25 altın." + (next == null ? "" : $" {next.Level}. seviyede {next.Name} çerçevesi."), 13, "#C6D2F2")); d.Children.Add(s); return d;
    }

    Border DailyCard(string name)
    {
        var card = Plate("#FFCA4B", 18); card.Margin = new Thickness(0, 18, 0, 0); var s = new StackPanel(); card.Child = s; var top = new DockPanel(); s.Children.Add(top); top.Children.Add(Head("Günlük görevler", 24));
        if (!IsLinked(name))
        {
            var open = MarketButton("Görevleri aç", "on"); open.MinHeight = 44; open.HorizontalAlignment = HorizontalAlignment.Right; open.Click += async (_, _) => { open.IsEnabled = false; Link(name); if (await Sync(name)) ShowStart(); else { open.IsEnabled = true; Toast("Sunucuya ulaşılamadı. İnternet bağlantını kontrol et."); } }; top.Children.Add(open);
            s.Children.Add(MText("Her gün üç görev ve giriş ödülü. Görevler ortak hesapta tutulur; altının ve eşyaların o hesaba taşınır.", 14, "#D6DEF6", false, 6)); return card;
        }
        if (!accounts.TryGetValue(name, out var a) || a.Gun is not { } g) { s.Children.Add(MText(serverUp == false ? "Görevler için internet bağlantısı gerekiyor." : "Yükleniyor…", 14, "#D6DEF6", false, 6)); return card; }
        long left = Math.Max(0, g.Kalan - (long)(DateTime.UtcNow - accountAt).TotalMilliseconds); var time = MText(left >= 3_600_000 ? $"{left / 3_600_000} saat kaldı" : $"{left / 60_000 + 1} dakika kaldı", 14, "#C6D2F2"); time.HorizontalAlignment = HorizontalAlignment.Right; time.VerticalAlignment = VerticalAlignment.Center; top.Children.Add(time);
        FrameworkElement Prize(string id, int gold, bool ok, bool al, string label)
        {
            if (al) { var t = MText("Alındı", 14, "#7DF0DC", true); t.VerticalAlignment = VerticalAlignment.Center; return t; }
            if (!ok) { var t = GoldText(gold, 16, BrushFrom("#FFDD85")); t.VerticalAlignment = VerticalAlignment.Center; return t; }
            var b = MarketButton($"Ödülü al, {Gold(gold)}", "gold", label + ", ödülü al"); b.MinHeight = 40; b.VerticalAlignment = VerticalAlignment.Center; b.Click += async (_, _) => { b.IsEnabled = false; await Claim(name, id); }; return b;
        }
        var row = new Grid { Margin = new Thickness(0, 12, 0, 0) }; row.ColumnDefinitions.Add(new ColumnDefinition()); row.ColumnDefinitions.Add(new ColumnDefinition { Width = GridLength.Auto }); s.Children.Add(row);
        var days = new UniformGrid { Columns = 7, Margin = new Thickness(-3, 0, 14, 0) }; row.Children.Add(days);
        for (int i = 0; i < g.Giris.Liste.Count; i++)
        {
            bool now = i + 1 == g.Giris.Gun && !g.Giris.Al, done = i + 1 < g.Giris.Gun || (i + 1 == g.Giris.Gun && g.Giris.Al); var c = new StackPanel(); var x = MText($"{i + 1}. gün", 12, "#C6D2F2"); x.TextAlignment = TextAlignment.Center; var y = MText(g.Giris.Liste[i].ToString(), 17, done ? "#7DF0DC" : now ? "#FFDD85" : "#FFFFFF", true); y.TextAlignment = TextAlignment.Center; c.Children.Add(x); c.Children.Add(y);
            days.Children.Add(new Border { Child = c, Margin = new Thickness(3, 0, 3, 0), Padding = new Thickness(0, 6, 0, 6), CornerRadius = new CornerRadius(11), BorderThickness = new Thickness(1.5), BorderBrush = now ? BrushFrom("#FFCA4B") : Brushes.Transparent, Background = BrushFrom(done ? "#1D4B57" : now ? "#4A3A2A" : "#26325C") });
        }
        var gift = Prize("giris", g.Giris.Gold, true, g.Giris.Al, "Giriş ödülü"); Grid.SetColumn(gift, 1); row.Children.Add(gift);
        var list = new UniformGrid { Columns = 2, Margin = new Thickness(-5, 10, -5, 0) }; s.Children.Add(list);
        void Task1(string title, int v, int goal, string color, FrameworkElement prize)
        {
            var d = new DockPanel(); DockPanel.SetDock(prize, Dock.Right); prize.Margin = new Thickness(14, 0, 0, 0); d.Children.Add(prize);
            var t = new StackPanel(); t.Children.Add(MText(title, 15, "#FFFFFF", true)); var b = Bar((double)v / goal, "#2EE6D0", 7); b.Margin = new Thickness(0, 6, 0, 3); t.Children.Add(b); t.Children.Add(MText($"{v} / {goal}", 12, "#C6D2F2")); d.Children.Add(t);
            list.Children.Add(new Border { Child = d, Margin = new Thickness(5), Padding = new Thickness(14, 9, 14, 9), CornerRadius = new CornerRadius(13), Background = BrushFrom("#26325C"), BorderBrush = BrushFrom(color), BorderThickness = new Thickness(4, 0, 0, 0) });
        }
        foreach (var x in g.Gorev) Task1(x.N, x.V, x.Goal, x.Z == 0 ? "#6FD36B" : x.Z == 1 ? "#5FB4FF" : "#FF7D9C", Prize(x.Id, x.Gold, x.Ok, x.Al, x.N));
        Task1("Üçünü de bitir", g.Gorev.Count(x => x.Ok), 3, "#FFCA4B", Prize("hep", g.Hep.Gold, g.Hep.Ok, g.Hep.Al, "Üçünü de bitir"));
        s.Children.Add(MText("Görevler en az 2 ayrı telefon ya da bilgisayarla oynanan, en az 5 soruluk odalarda ilerler.", 13, "#C6D2F2", false, 8)); return card;
    }
    /// <summary>Ödülü sunucudan ister. Sunucu aynı ödülü ikinci kez vermez.</summary>
    async Task Claim(string name, string id)
    {
        try
        {
            var p = EnsureProfile(name); if (p.Token is not { } token || inMatch) return; await Sync(name); var a = await Call<Account>("api/hesap/odul", token, new { ne = id }); if (token != p.Token || inMatch) return;
            if (a.Error != null) { Toast(a.Error); await Sync(name); } else { await Adopt(name, p, a); }
            RefreshView(); if (a.Odul > 0) Toast($"{Gold(a.Odul)} hesabına eklendi.");
        }
        catch (Exception ex) when (NetFail(ex)) { RefreshView(); Toast("Sunucuya ulaşılamadı. Biraz sonra yeniden dene."); }
    }

    /// <summary>İki arkadaşın karnesi. Yalnızca ikisi görebilir; sunucu arkadaş olmayana vermez.</summary>
    async void ShowCard(Friend f)
    {
        if (marketPlayer is not { } name || EnsureProfile(name).Token is not { } token) return; FriendCard k;
        try { var r = await Call<FriendCardReply>("api/hesap/arkadas", token, new { act = "karne", pid = f.Pid }); if (r.Karne == null) { Toast(r.Error ?? "Karne açılamadı."); return; } k = r.Karne; }
        catch (Exception ex) when (NetFail(ex)) { Toast("Sunucuya ulaşılamadı. Biraz sonra yeniden dene."); return; }
        if (view != "coklu") return;
        var w = new Window { Title = "Karne", Width = 540, SizeToContent = SizeToContent.Height, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, ResizeMode = ResizeMode.NoResize, ShowInTaskbar = false, Background = BrushFrom("#121A36") };
        var s = new StackPanel { Margin = new Thickness(26, 18, 26, 22) }; w.Content = s; TextBlock Mid(TextBlock t) { t.TextAlignment = TextAlignment.Center; return t; }
        var two = new UniformGrid { Columns = 2 }; s.Children.Add(two);
        void Side(FrameworkElement face, string n, int level) { var c = new StackPanel(); c.Children.Add(face); var l = NameLevel(n, level); l.HorizontalAlignment = HorizontalAlignment.Center; c.Children.Add(l); two.Children.Add(c); }
        Side(Portrait(EnsureProfile(name), 120), name, EnsureProfile(name).Level); Side(Portrait(f.Av, f.Fr, 120), f.Name, f.Sv);
        if (k.N == 0) s.Children.Add(Mid(MText("Karne birlikte bitirdiğiniz ilk maçtan sonra dolmaya başlar. En az 5 soruluk oda maçları sayılır.", 15, "#D6DEF6", false, 16)));
        else
        {
            var h = Head($"{f.Name} oyuncusuna karşı {k.Ben} galibiyet, {k.O} yenilgi", 21); h.Margin = new Thickness(0, 14, 0, 4); s.Children.Add(Mid(h)); s.Children.Add(Mid(MText($"Birlikte {k.N} maç. Galibiyet, maçı onun önünde bitirmendir.", 13, "#C6D2F2")));
            void Duo(string t, int a, int b)
            {
                var d = new DockPanel { Margin = new Thickness(0, 12, 0, 0) }; var x = MText(a.ToString(), 21, "#7DF0DC", true); x.Width = 46; var y = MText(b.ToString(), 21, "#FF9FB0", true); y.Width = 46; y.TextAlignment = TextAlignment.Right; DockPanel.SetDock(y, Dock.Right); d.Children.Add(x); d.Children.Add(y);
                var m = new StackPanel(); m.Children.Add(Mid(MText(t, 13, "#D6DEF6"))); var g = Bar(a + b == 0 ? .5 : (double)a / (a + b), "#2EE6D0", 9); ((Border)g.Children[0]).Background = BrushFrom("#FF7D9C"); m.Children.Add(g); d.Children.Add(m); s.Children.Add(d);
            }
            Duo("Önde bitirme", k.Ben, k.O); Duo("Tam isabet", k.TamBen, k.TamO); s.Children.Add(MText("Son maçlar", 17, "#FFFFFF", true, 16));
            foreach (var g in k.Son)
            {
                var r = new UniformGrid { Columns = 3, Margin = new Thickness(0, 7, 0, 0) }; r.Children.Add(MText(DateTimeOffset.FromUnixTimeMilliseconds(g.T).LocalDateTime.ToString("d MMMM", Tr), 14, "#C6D2F2")); r.Children.Add(Mid(MText($"{g.Ben} – {g.O}", 15, "#FFFFFF", true)));
                var e = MText(g.W switch { "ben" => "Öndeydin", "o" => "Gerideydin", "takim" => "Aynı takım", _ => "Eşit" }, 14, g.W == "ben" ? "#7DF0DC" : g.W == "o" ? "#FF9FB0" : "#D6DEF6", true); e.TextAlignment = TextAlignment.Right; r.Children.Add(e); s.Children.Add(r);
            }
        }
        var close = MarketButton("Kapat", "plain"); close.IsCancel = true; close.MinHeight = 44; close.Margin = new Thickness(0, 18, 0, 0); s.Children.Add(close); w.ShowDialog();
    }
}
