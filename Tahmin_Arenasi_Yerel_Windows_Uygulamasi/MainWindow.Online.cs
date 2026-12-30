using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media.Imaging;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;

namespace TahminArenasi;

/// <summary>Telefonlarla ortak hesap ve odalar. Bağlı oyuncunun altını ve eşyaları sunucudadır; burada yapılanlar sıraya yazılıp eşitlenir.</summary>
public partial class MainWindow
{
    static readonly Uri Server = ServerUri();
    static readonly HttpClient Http = new() { BaseAddress = Server, Timeout = TimeSpan.FromSeconds(12) };
    static readonly JsonSerializerOptions Lean = new() { DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull, PropertyNamingPolicy = JsonNamingPolicy.CamelCase, PropertyNameCaseInsensitive = true };
    // Windows oyunundaki ödül adları ile sunucudaki kodları
    static readonly Dictionary<string, string> RewardCode = new()
    {
        ["+2 PUAN"] = "p2", ["+5 PUAN"] = "p5", ["-5 PUAN"] = "ceza", ["RAKİP -2 PUAN"] = "r2", ["RAKİP -3 PUAN"] = "r3", ["X2 PUAN"] = "x2", ["PUAN TRANSFERİ"] = "al",
        ["İPUCU"] = "ipucu", ["GÜÇLÜ İPUCU"] = "guclu", ["SORU DEĞİŞTİRME"] = "soru", ["+10 SANİYE"] = "sure", ["CASUS"] = "casus"
    };
    readonly HashSet<string> syncing = new(StringComparer.OrdinalIgnoreCase);
    bool inMatch; bool? serverUp;
    WebView2? roomView;

    /// <summary>Adres sabittir. Deneme için yalnızca bu bilgisayardaki bir sunucuya çevrilebilir.</summary>
    static Uri ServerUri()
    {
        var t = Environment.GetEnvironmentVariable("TAHMIN_SUNUCU");
        return Uri.TryCreate(t, UriKind.Absolute, out var u) && u.IsLoopback ? u : new Uri("https://tahmin-arenasi.alibas9013.workers.dev/");
    }

    sealed class SyncOp
    {
        public string Id { get; set; } = Guid.NewGuid().ToString("N");
        public string T { get; set; } = "";
        public string? Item { get; set; }
        public int? Bet { get; set; }
        public int? Pay { get; set; }
        public int? Gold { get; set; }
        public List<string>? Owned { get; set; }
        public List<string>? Sets { get; set; }
        public List<string>? Bag { get; set; }
        public List<string>? Wear { get; set; }
    }
    sealed class Rejected { public string Id { get; set; } = ""; public string Error { get; set; } = ""; }
    sealed class Account
    {
        public string? Error { get; set; } public string? Token { get; set; } public string? Code { get; set; } public bool Cikis { get; set; } public string? Ad { get; set; } public LoginInfo? Giris { get; set; } public GuestInfo? Misafir { get; set; }
        public string Pid { get; set; } = ""; public int Gold { get; set; } public string Av { get; set; } = ""; public string Fr { get; set; } = ""; public string Ef { get; set; } = ""; public string? Photo { get; set; } public string? Un { get; set; } public int Sv { get; set; } public LevelInfo? Puan { get; set; } public WeekInfo? Lig { get; set; } public QuizInfo? Gunluk { get; set; } public Daily? Gun { get; set; } public int Odul { get; set; }
        public List<string> Rewards { get; set; } = new(); public List<string> Owned { get; set; } = new(); public List<string> Ach { get; set; } = new(); public List<Rejected> No { get; set; } = new();
    }
    sealed class LoginInfo { public string Ad { get; set; } = ""; public string Tel { get; set; } = ""; }
    sealed class GuestInfo { public int Gold { get; set; } public int Games { get; set; } }
    sealed class WeekInfo { public int P { get; set; } }
    sealed class QuizInfo { public int I { get; set; } public bool Bitti { get; set; } public int P { get; set; } }
    sealed class LevelInfo { public int L { get; set; } public int Cur { get; set; } public int Need { get; set; } }
    sealed class DailyTask { public string Id { get; set; } = ""; public string N { get; set; } = ""; public int V { get; set; } public int Goal { get; set; } public int Z { get; set; } public int Gold { get; set; } public bool Ok { get; set; } public bool Al { get; set; } }
    sealed class LoginGift { public int Gun { get; set; } public int Gold { get; set; } public bool Al { get; set; } public List<int> Liste { get; set; } = new(); }
    sealed class Daily { public List<DailyTask> Gorev { get; set; } = new(); public DailyTask Hep { get; set; } = new(); public LoginGift Giris { get; set; } = new(); public long Kalan { get; set; } }
    sealed class CardGame { public long T { get; set; } public int Ben { get; set; } public int O { get; set; } public string W { get; set; } = ""; }
    sealed class FriendCard { public int N { get; set; } public int Ben { get; set; } public int O { get; set; } public int TamBen { get; set; } public int TamO { get; set; } public List<CardGame> Son { get; set; } = new(); }
    sealed class FriendCardReply { public string? Error { get; set; } public FriendCard? Karne { get; set; } }
    sealed class OpenRoom { public string Code { get; set; } = ""; public string Title { get; set; } = ""; public int N { get; set; } public string Phase { get; set; } = ""; public RoomLook? Look { get; set; } }
    sealed class RoomLook { public string? Av { get; set; } public string? Fr { get; set; } }
    sealed class RoomList { public List<OpenRoom> Rooms { get; set; } = new(); }
    sealed class Friend { public string Pid { get; set; } = ""; public int Sv { get; set; } public string Name { get; set; } = ""; public string? Un { get; set; } public string Av { get; set; } = "av07"; public string Fr { get; set; } = "fr00"; public bool On { get; set; } public string? Room { get; set; } }
    sealed class FriendList { public string? Error { get; set; } public string? Msg { get; set; } public string Code { get; set; } = ""; public List<Friend> List { get; set; } = new(); public List<Friend> Gelen { get; set; } = new(); public List<Friend> Davet { get; set; } = new(); }
    static readonly Dictionary<string, (string Name, string Color)> Titles = new() { ["firtina"] = ("FIRTINA", "#5FD0FF"), ["yenilmez"] = ("YENİLMEZ", "#FF9A4A"), ["efsane"] = ("EFSANE", "#FFCA4B"), ["kahin"] = ("KÂHİN", "#C39BFF"), ["zihin"] = ("ZİHİN OKUYUCU", "#FF8BE0"), ["yilbasi"] = ("YILBAŞI YILDIZI", "#8DFFB0"), ["y2027"] = ("2027 ŞAMPİYONU", "#FFD34D"), ["gecesamp"] = ("GECE ŞAMPİYONU", "#FF9AD0"), ["geceyildiz"] = ("GECE YILDIZI", "#8FE8FF") };
    TextBlock? TitleText(string? id, double size = 12) => id != null && Titles.TryGetValue(id, out var t) ? MText(t.Name, size, t.Color, true) : null;
    static Task<FriendList> Friends(string token, object body) => Call<FriendList>("api/hesap/arkadas", token, body);
    sealed class RoomInfo { public bool Ok { get; set; } public string? Code { get; set; } public string? Error { get; set; } }

    bool IsLinked(string name) => profiles.TryGetValue(NormalizePlayerName(name), out var p) && p.Token != null;
    void Record(string name, SyncOp op) { var p = EnsureProfile(name); if (p.Token != null) p.Ops.Add(op); }
    void RecordWear(string name, MarketItem x) { if (!x.Retired && x.Id != "av00") Record(name, new SyncOp { T = "kusan", Item = x.Id }); else if (x.Kind == "avatar") EnsureProfile(name).PhotoDirty = true; }
    void RecordReward(string name, string kind, string reward) { if (RewardCode.TryGetValue(reward, out var c)) Record(name, new SyncOp { T = kind, Item = c }); }

    static async Task<T> Call<T>(string path, string? token = null, object? body = null) where T : class
    {
        using var m = new HttpRequestMessage(body == null ? HttpMethod.Get : HttpMethod.Post, path);
        if (token != null) m.Headers.Add("x-arena", token);
        if (body != null) m.Content = new StringContent(JsonSerializer.Serialize(body, Lean), Encoding.UTF8, "application/json");
        using var r = await Http.SendAsync(m); var s = await r.Content.ReadAsStringAsync();
        return JsonSerializer.Deserialize<T>(s, Lean) ?? throw new HttpRequestException("Boş yanıt");
    }
    static bool NetFail(Exception ex) => ex is HttpRequestException or TaskCanceledException or JsonException or IOException;

    /// <summary>Oyuncuya ortak hesap açar ve buradaki altın, eşya ve jokerleri bir kez taşınmak üzere sıraya yazar.</summary>
    void Link(string name)
    {
        var p = EnsureProfile(name); if (p.Token != null) return;
        p.Token = Convert.ToHexString(RandomNumberGenerator.GetBytes(24)).ToLowerInvariant();
        p.Ops.Clear();
        p.Ops.Add(new SyncOp { T = "aktar", Gold = GoldOf(name), Owned = p.Owned.ToList(), Sets = p.ClaimedSets.ToList(),
            Bag = playerRewards.TryGetValue(name, out var l) ? l.Where(RewardCode.ContainsKey).Select(x => RewardCode[x]).ToList() : new(),
            Wear = new[] { p.AvatarId, p.FrameId, p.EffectId }.Where(x => FindItem(x) is { Retired: false } && x != "av00").ToList() });
        if (!string.IsNullOrWhiteSpace(p.CustomAvatarPath)) p.PhotoDirty = true;
        SaveProfiles();
    }

    /// <summary>Sıradaki işlemleri gönderir, sunucudaki son durumu alır. Maç sürerken uygulanmaz.</summary>
    async Task<bool> Sync(string? player)
    {
        if (player == null) return false;
        var name = NormalizePlayerName(player);
        if (!profiles.TryGetValue(name, out var p) || p.Token == null || inMatch || !syncing.Add(name)) return false;
        try
        {
            var rejected = new List<string>(); Account a;
            do
            {
                var sent = p.Ops.Take(200).ToList(); var token = p.Token;
                a = await Call<Account>("api/hesap/esitle", token, new { name, ops = sent });
                if (token != p.Token) return false;                       // bu arada başka hesaba bağlandı
                if (a.Error != null)
                {
                    serverUp = true; if (a.Cikis && !p.SignedOut) { p.SignedOut = true; SaveProfiles(); Toast(a.Error); RefreshView(); }
                    return false;
                }
                foreach (var no in a.No) rejected.Add((FindItem(sent.FirstOrDefault(o => o.Id == no.Id)?.Item)?.Name is { } n ? n + ": " : "") + no.Error);
                p.Ops.RemoveAll(sent.Contains);
            } while (p.Ops.Count > 0);
            if (p.PhotoDirty)
            {
                p.PhotoDirty = false; var r = await Call<Account>("api/hesap/foto", p.Token, new Dictionary<string, object?> { ["data"] = PhotoData(p.CustomAvatarPath) });
                if (r.Error == null) { a = r; p.SrvPhoto = r.Photo; }
            }
            serverUp = true;
            if (inMatch || p.Ops.Count > 0) { SaveProfiles(); return true; }
            bool changed = await Adopt(name, p, a);
            if (rejected.Count > 0) Toast(string.Join("\n", rejected.Distinct().Take(3)));
            if (changed) RefreshView();
            return true;
        }
        catch (Exception ex) when (NetFail(ex)) { bool was = serverUp != false; serverUp = false; if (was) RefreshView(); return false; }
        finally { syncing.Remove(name); }
    }

    async Task<bool> Adopt(string name, PlayerProfile p, Account a)
    {
        string before = Print();
        string Print() => GoldOf(name) + "|" + p.AvatarId + p.FrameId + p.EffectId + p.CustomAvatarPath + p.Owned.Count + p.Title + DayKey(name) + p.Level + "|" + (playerRewards.TryGetValue(name, out var l) ? string.Join(",", l) : "");
        playerBalances[name] = a.Gold; p.Title = a.Un; if (a.Sv > 0) p.Level = a.Sv; accounts[name] = a; accountAt = DateTime.UtcNow;
        var kept = p.Owned.Where(x => x is "av00" or "fr00" or "ef00" || FindItem(x) is { Retired: true }).ToList();
        p.Owned.Clear(); foreach (var x in kept.Concat(a.Owned)) p.Owned.Add(x);
        // Sunucudaki seçim değiştiyse (telefondan değiştirilmişse) buraya da geçer; satıştan kalkan eski ürünler yalnızca burada durur.
        if (a.Av != p.SrvAv && FindItem(a.Av) is { } av) { p.AvatarId = av.Id; p.AvatarIcon = av.Icon; }
        if (a.Fr != p.SrvFr && FindItem(a.Fr) != null) p.FrameId = a.Fr;
        if (a.Ef != p.SrvEf && FindItem(a.Ef) != null) p.EffectId = a.Ef;
        (p.SrvAv, p.SrvFr, p.SrvEf) = (a.Av, a.Fr, a.Ef);
        var back = RewardCode.ToDictionary(x => x.Value, x => x.Key); var bag = a.Rewards.Where(back.ContainsKey).Select(x => back[x]).ToList();
        if (bag.Count > 0) playerRewards[name] = bag; else playerRewards.Remove(name);
        foreach (var s in a.Ach.Where(x => x.StartsWith("set_"))) p.ClaimedSets.Add(s[4..]);
        if (a.Photo != p.SrvPhoto)
        {
            if (a.Photo == null) { p.CustomAvatarPath = null; p.SrvPhoto = null; }
            else try
                {
                    var bytes = await Http.GetByteArrayAsync(a.Photo.TrimStart('/')); var dir = Path.Combine(dataDir, "avatars"); Directory.CreateDirectory(dir);
                    var file = Path.Combine(dir, "hesap_" + string.Concat(a.Photo.Split('/')[^1].Where(char.IsLetterOrDigit)) + ".jpg"); File.WriteAllBytes(file, bytes);
                    p.CustomAvatarPath = file; p.SrvPhoto = a.Photo;
                }
                catch (Exception ex) when (NetFail(ex) || ex is UnauthorizedAccessException) { }
        }
        SavePlayerRewards(); SaveProfiles(); return before != Print();
    }

    /// <summary>Fotoğrafı sunucunun kabul ettiği küçük kare JPEG'e çevirir.</summary>
    static string? PhotoData(string? path)
    {
        var src = LoadPhoto(path); if (src == null) return null;
        int side = Math.Min(src.PixelWidth, src.PixelHeight); double k = 240.0 / side;
        var crop = new TransformedBitmap(new CroppedBitmap(src, new Int32Rect((src.PixelWidth - side) / 2, (src.PixelHeight - side) / 2, side, side)), new System.Windows.Media.ScaleTransform(k, k));
        var enc = new JpegBitmapEncoder { QualityLevel = 78 }; enc.Frames.Add(BitmapFrame.Create(crop)); using var ms = new MemoryStream(); enc.Save(ms);
        var s = "data:image/jpeg;base64," + Convert.ToBase64String(ms.ToArray()); return s.Length < 60_000 ? s : null;
    }

    // ---- Hesap bağlama ----
    void ShowAccount(string name)
    {
        var w = new Window { Title = "Hesabım", Width = 560, SizeToContent = SizeToContent.Height, Owner = this, WindowStartupLocation = WindowStartupLocation.CenterOwner, ResizeMode = ResizeMode.NoResize, ShowInTaskbar = false, Background = BrushFrom("#121A36") };
        var s = new StackPanel { Margin = new Thickness(26, 20, 26, 24) }; w.Content = s;
        var head = new StackPanel { Orientation = Orientation.Horizontal }; head.Children.Add(Portrait(EnsureProfile(name), 104));
        var t = new StackPanel { Margin = new Thickness(12, 0, 0, 0), VerticalAlignment = VerticalAlignment.Center }; t.Children.Add(Head(name, 26)); t.Children.Add(MText(Gold(GoldOf(name)), 16, "#FFDD85", true, 2)); if (TitleText(EnsureProfile(name).Title, 14) is { } tt) t.Children.Add(tt); head.Children.Add(t); s.Children.Add(head); if (LevelBar(name) is { } bar) s.Children.Add(bar);
        var p0 = EnsureProfile(name); var login = accounts.TryGetValue(name, out var known) ? known.Giris : null;
        s.Children.Add(MText(p0.SignedOut ? "Bu hesaptan başka bir cihazdan çıkış yapıldı. Aşağıdan yeniden giriş yap; buradaki bekleyen işlemler o zaman eklenir."
            : login != null ? $"Kullanıcı adın: {login.Ad}   Telefon: {login.Tel}\nAynı ad ve şifreyle telefondan da girebilirsin. Şifre ve numara, telefondaki Profil sayfasından değişir."
            : "Kullanıcı adı ve şifre belirle. Bilgisayar değişse ya da oyun silinse de altının ve eşyaların geri gelir.", 14, p0.SignedOut ? "#FFD08A" : "#D6DEF6", false, 12));

        s.Children.Add(MText(login != null && !p0.SignedOut ? "Başka bir hesaba geç" : "Hesabına gir ya da yeni hesap aç", 17, "#FFFFFF", true, 16));
        var user = Line("Kullanıcı adı", 16); var pass = new PasswordBox { MaxLength = 72, Height = 42, FontSize = 17, Padding = new Thickness(10, 6, 10, 6), VerticalContentAlignment = VerticalAlignment.Center, Background = BrushFrom("#0B1230"), Foreground = System.Windows.Media.Brushes.White, CaretBrush = System.Windows.Media.Brushes.White, BorderBrush = BrushFrom("#5B6AA0") };
        System.Windows.Automation.AutomationProperties.SetName(pass, "Şifre"); s.Children.Add(MText("Şifre, en az 6 karakter", 13, "#C6D2F2", false, 8)); s.Children.Add(pass);
        var tel = Line("Telefon numarası, yalnızca yeni hesap açarken", 20, "Telefon numarası");
        TextBox Line(string label, int max, string? id = null)
        {
            s.Children.Add(MText(label, 13, "#C6D2F2", false, 8));
            var b = new TextBox { MaxLength = max, Height = 42, FontSize = 17, Padding = new Thickness(10, 6, 10, 6), VerticalContentAlignment = VerticalAlignment.Center, Background = BrushFrom("#0B1230"), Foreground = System.Windows.Media.Brushes.White, CaretBrush = System.Windows.Media.Brushes.White, BorderBrush = BrushFrom("#5B6AA0") };
            System.Windows.Automation.AutomationProperties.SetName(b, id ?? label); s.Children.Add(b); return b;
        }
        var two = new Grid { Margin = new Thickness(0, 12, 0, 0) }; two.ColumnDefinitions.Add(new ColumnDefinition()); two.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(10) }); two.ColumnDefinitions.Add(new ColumnDefinition()); s.Children.Add(two);
        var enter = MarketButton("Giriş yap", "on"); enter.MinHeight = 46; two.Children.Add(enter); var open = MarketButton("Yeni hesap aç", "plain"); open.MinHeight = 46; Grid.SetColumn(open, 2); two.Children.Add(open);

        s.Children.Add(MText("Ya da telefondaki kodla bağla", 15, "#FFFFFF", true, 16));
        var row = new DockPanel { Margin = new Thickness(0, 6, 0, 0) }; s.Children.Add(row);
        var bind = MarketButton("Bağla", "plain", "Hesabı bağla"); bind.MinWidth = 110; bind.MinHeight = 44; bind.Margin = new Thickness(10, 0, 0, 0); DockPanel.SetDock(bind, Dock.Right); row.Children.Add(bind);
        var code = CodeBox(8, 20, "Taşıma kodu"); row.Children.Add(code);
        var state = MText("", 14, "#7DF0DC", true, 12); s.Children.Add(state);
        void Lock(bool on) => bind.IsEnabled = enter.IsEnabled = open.IsEnabled = !on;
        async Task<bool> Ready()
        {
            state.Text = "Sunucuya bağlanılıyor…"; if (EnsureProfile(name).SignedOut) return true; Link(name);
            for (int i = 0; i < 40 && syncing.Contains(NormalizePlayerName(name)); i++) await Task.Delay(150);
            bool ok = await Sync(name) || EnsureProfile(name).SignedOut; if (!ok) state.Text = "Sunucuya ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene."; return ok;
        }
        bool Taken(string token) { if (!profiles.Any(x => x.Value != EnsureProfile(name) && x.Value.Token == token)) return false; state.Text = "Bu hesap bu bilgisayarda başka bir oyuncuya bağlı."; return true; }
        async Task Use(string token, string done)
        {
            var p = EnsureProfile(name); p.Token = token; p.SignedOut = false; p.SrvAv = p.SrvFr = p.SrvEf = null; SaveProfiles();
            state.Text = await Sync(name) ? $"{done} Bakiyen {Gold(GoldOf(name))}." : "Hesap bağlandı, son durum birazdan alınacak.";
        }
        async void Try(Func<Task> work)
        {
            Lock(true);
            try { await work(); }
            catch (Exception ex) when (NetFail(ex)) { state.Text = "Sunucuya ulaşılamadı. Biraz sonra yeniden dene."; }
            finally { Lock(false); }
        }
        enter.Click += (_, _) => Try(async () =>
        {
            if (user.Text.Trim().Length == 0 || pass.Password.Length == 0) { state.Text = "Kullanıcı adını ve şifreni yaz."; return; }
            if (!await Ready()) return; var old = EnsureProfile(name).Token!; bool dead = EnsureProfile(name).SignedOut;
            var a = await Call<Account>("api/giris/gir", old, new { ad = user.Text, sifre = pass.Password });
            if (a.Token == null) { state.Text = a.Error ?? "Giriş yapılamadı."; return; }
            if (Taken(a.Token)) return;
            if (a.Misafir is { } m && !dead)
            {
                // Buradaki altın ve eşya kaybolmasın: eklenmeden hesap değiştirilmez.
                if (!Dialog($"{name} oyuncusunun bu bilgisayarda {Gold(m.Gold)} altını ve kendi eşyaları var. Hepsi {a.Ad} hesabına eklenecek ve geri ayrılamaz.", "Hesaba ekle", "Ekle ve gir")) { state.Text = "Vazgeçildi, bir şey değişmedi."; return; }
                var r = await Call<Account>("api/giris/birlestir", a.Token, new { eski = old }); if (r.Error != null) { state.Text = r.Error; return; }
            }
            pass.Clear(); await Use(a.Token, "Giriş yapıldı.");
        });
        open.Click += (_, _) => Try(async () =>
        {
            if (EnsureProfile(name).SignedOut) { state.Text = "Önce kapatılan hesabına giriş yap."; return; }
            if (user.Text.Trim().Length == 0 || pass.Password.Length == 0 || tel.Text.Trim().Length == 0) { state.Text = "Kullanıcı adı, şifre ve telefon numarası yaz."; return; }
            if (!await Ready()) return;
            var a = await Call<Account>("api/giris/ac", EnsureProfile(name).Token, new { ad = user.Text, sifre = pass.Password, tel = tel.Text });
            if (a.Token == null) { state.Text = a.Error ?? "Hesap açılamadı."; return; }
            pass.Clear(); await Use(a.Token, $"Hesabın hazır: {a.Ad}.");
        });
        bind.Click += (_, _) => Try(async () =>
        {
            if (code.Text.Length != 8) { state.Text = "Kod 8 harf ve rakamdan oluşur."; return; }
            if (!await Ready()) return; var a = await Call<Account>("api/hesap/getir", EnsureProfile(name).Token, new { code = code.Text });
            if (a.Token == null) { state.Text = a.Error ?? "Kod kabul edilmedi."; return; }
            if (!Taken(a.Token)) await Use(a.Token, "Hesaplar birleşti.");
        });
        var edit = MarketButton("Fotoğraf ve görünümü düzenle", "plain"); edit.MinHeight = 44; edit.Margin = new Thickness(0, 14, 0, 0); edit.Click += (_, _) => { w.Close(); ShowPlayerProfile(name); }; s.Children.Add(edit);
        var close = MarketButton("Kapat", "plain"); close.IsCancel = true; close.MinHeight = 44; close.Margin = new Thickness(0, 8, 0, 0); s.Children.Add(close);
        w.ShowDialog(); RefreshView();
    }

    // ---- Oda ----
    async void CreateRoom(string name)
    {
        Busy("Oda kuruluyor…"); Link(name); await Sync(name);
        try { var r = await Call<RoomInfo>("api/rooms", null, new { token = EnsureProfile(name).Token }); if (view != "bekle") return; if (r.Code == null) { ShowMulti(r.Error ?? "Oda açılamadı."); return; } await OpenRoomView(name, r.Code); }
        catch (Exception ex) when (NetFail(ex)) { serverUp = false; if (view == "bekle") ShowMulti("Sunucuya ulaşılamadı. İnternet bağlantını kontrol et."); }
    }
    async void JoinRoom(string name, string code)
    {
        if (code.Length != 4) { ShowMulti("Oda kodu 4 harftir."); return; }
        Busy("Odaya giriliyor…"); Link(name); await Sync(name);
        try { var r = await Call<RoomInfo>("api/rooms/" + code); if (view != "bekle") return; if (!r.Ok) { if (lastRoom == code) lastRoom = null; ShowMulti($"{code} kodlu açık oda yok. Kodu kontrol et."); return; } await OpenRoomView(name, code); }
        catch (Exception ex) when (NetFail(ex)) { serverUp = false; if (view == "bekle") ShowMulti("Sunucuya ulaşılamadı. İnternet bağlantını kontrol et."); }
    }

    /// <summary>Günün sorusu, haftalık lig ve etkinlikler telefondaki sayfanın aynısıdır; pencerenin içinde açılır.</summary>
    async void OpenPage(string name, string page, string title)
    {
        Busy(title + " açılıyor…"); Link(name); await Sync(name); if (view != "bekle") return;
        if (serverUp == false) { ShowStart(); Toast("Sunucuya ulaşılamadı. İnternet bağlantını kontrol et."); return; }
        await OpenRoomView(name, null, page, title);
    }

    async Task OpenRoomView(string name, string? code, string? page = null, string title = "")
    {
        void Back(string? message) { if (page == null) ShowMulti(message); else { ShowStart(); if (message != null) Toast(message); } }
        try { CoreWebView2Environment.GetAvailableBrowserVersionString(); }
        catch (WebView2RuntimeNotFoundException)
        {
            Back(null);
            if (Dialog("Oda ekranı için Microsoft'un ücretsiz WebView2 bileşeni gerekiyor. Windows 11'de hazır gelir, bu bilgisayarda bulunamadı.\n\nMicrosoft'un indirme sayfası açılsın mı?", "Bir bileşen eksik", "Sayfayı aç")) OpenBrowser("https://developer.microsoft.com/microsoft-edge/webview2/");
            return;
        }
        view = page == null ? "oda" : "sayfa"; if (code != null) lastRoom = code; StopTimer(); RemoveActiveProfile(); Root.Children.Clear();
        var g = new Grid { Background = BrushFrom("#0A1026") }; g.RowDefinitions.Add(new RowDefinition { Height = GridLength.Auto }); g.RowDefinitions.Add(new RowDefinition());
        var bar = new DockPanel { Margin = new Thickness(16, 9, 16, 9), LastChildFill = false }; g.Children.Add(bar);
        var back = MarketButton(page == null ? "← Odadan çık" : "← Giriş ekranı", "plain"); back.Click += (_, _) => { if (page != null || Dialog("Odadan çıkıyorsun. Aynı kodla geri dönebilirsin.", "Odadan çık", "Çık")) LeaveRoom(); }; bar.Children.Add(back);
        var kod = MText(page == null ? "Oda kodu" : "", 14, "#C6D2F2"); kod.Margin = new Thickness(18, 0, 8, 0); kod.VerticalAlignment = VerticalAlignment.Center; bar.Children.Add(kod);
        var big = Head(code ?? title, 24, "#FFDD85"); big.VerticalAlignment = VerticalAlignment.Center; System.Windows.Automation.AutomationProperties.SetName(big, code == null ? title + " sayfası" : "Oda kodu " + code); bar.Children.Add(big);
        var who = new StackPanel { Orientation = Orientation.Horizontal }; who.Children.Add(Portrait(EnsureProfile(name), 40)); var n = MText(name, 15, "#FFFFFF", true); n.Margin = new Thickness(6, 0, 0, 0); n.VerticalAlignment = VerticalAlignment.Center; who.Children.Add(n); DockPanel.SetDock(who, Dock.Right); bar.Children.Add(who);
        var v = roomView = new WebView2 { DefaultBackgroundColor = System.Drawing.Color.FromArgb(10, 16, 38) }; // WebView2 baştan görünür olmalı: gizli başlatılırsa sonradan görünür yapılsa da çizilmiyor. Yazı bu yüzden ayrı satırda.
        g.RowDefinitions.Insert(1, new RowDefinition { Height = GridLength.Auto }); var wait = Head(page == null ? "Oda açılıyor…" : "Yükleniyor…", 24); wait.HorizontalAlignment = HorizontalAlignment.Center; wait.Margin = new Thickness(0, 14, 0, 14); Grid.SetRow(wait, 1); g.Children.Add(wait);
        v.NavigationCompleted += (_, e) => { if (e.IsSuccess) wait.Visibility = Visibility.Collapsed; else if (roomView == v) wait.Text = "Sayfa açılamadı. İnternet bağlantını kontrol edip yeniden gir."; };
        Grid.SetRow(v, 2); g.Children.Add(v); Root.Children.Add(g);
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TahminArenasi", "oda"));
            await v.EnsureCoreWebView2Async(env); if (roomView != v) return;
            var c = v.CoreWebView2; c.Settings.AreDevToolsEnabled = false; c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = true;
            string origin = Server.GetLeftPart(UriPartial.Authority);
            // Hesap kimliği yalnızca oyunun kendi sayfasına verilir.
            await c.AddScriptToExecuteOnDocumentCreatedAsync($"if(location.origin==={JsonSerializer.Serialize(origin)}){{try{{localStorage.setItem('arena_token',{JsonSerializer.Serialize(JsonSerializer.Serialize(EnsureProfile(name).Token))});localStorage.setItem('arena_name',{JsonSerializer.Serialize(JsonSerializer.Serialize(name))})}}catch(e){{}}}}");
            c.NavigationStarting += (_, e) => { if (e.Uri.StartsWith("blob:" + origin + "/", StringComparison.Ordinal)) return; if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var u) || u.GetLeftPart(UriPartial.Authority) != origin) { e.Cancel = true; OpenBrowser(e.Uri); } };
            c.NewWindowRequested += (_, e) => { e.Handled = true; OpenBrowser(e.Uri); };
            c.SourceChanged += (_, _) => { if (roomView == v && Uri.TryCreate(c.Source, UriKind.Absolute, out var u) && u.AbsolutePath == "/") Dispatcher.BeginInvoke(() => { if (roomView == v) LeaveRoom(); }); };
            // Resimlerin yüklenmesi beklenmez: sayfa kurulur kurulmaz oda gösterilir.
            c.DOMContentLoaded += (_, _) => { wait.Visibility = Visibility.Collapsed; };
            c.ProcessFailed += (_, _) => Dispatcher.BeginInvoke(() => { if (roomView == v) { LeaveRoom(); Toast(page == null ? "Oda ekranı kapandı. Aynı kodla yeniden girebilirsin." : "Sayfa kapandı. Yeniden açabilirsin."); } });
            c.Navigate(origin + (page == null ? "/o/" + code : page is "kizma" or "parti" ? "/" + page + "/" : "/s/" + page));
        }
        catch (Exception ex) when (ex is System.Runtime.InteropServices.COMException or IOException or UnauthorizedAccessException or InvalidOperationException) { if (roomView == v) { CloseRoomView(); Back("Sayfa açılamadı: " + ex.Message); } }
    }
    static void OpenBrowser(string url) { if (Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme == Uri.UriSchemeHttps) try { System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true }); } catch (System.ComponentModel.Win32Exception) { } }
    void CloseRoomView() { var v = roomView; roomView = null; v?.Dispose(); }
    void LeaveRoom() { bool room = view != "sayfa"; CloseRoomView(); if (room) ShowMulti(null); else ShowStart(); _ = Sync(marketPlayer); }
}
