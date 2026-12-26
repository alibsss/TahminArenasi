using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace TahminArenasi;

/// <summary>Sıra efektleri: soru kartının ve market kartlarının arkasında çizilen hafif parçacık katmanı.</summary>
public sealed class EffectLayer : FrameworkElement
{
    sealed record Spec(string Kind, string[] Colors, int Count, double Size, string Shape, string Back);
    static readonly Dictionary<string, Spec> Specs = new()
    {
        ["ef01"] = new("rise", new[] { "#FF4D1F", "#FF9A32", "#FFD34D" }, 90, 9, "", "#4A1006"),
        ["ef02"] = new("fall", new[] { "#FFFFFF", "#BDF1FF", "#55D9FF" }, 34, 7, "flake", "#0F4F86"),
        ["ef03"] = new("bolt", new[] { "#FFF27A", "#FFFFFF" }, 3, 0, "", "#352C86"),
        ["ef04"] = new("web", new[] { "#E6DCFF" }, 0, 0, "", "#33204F"),
        ["ef05"] = new("twinkle", new[] { "#FFFFFF", "#8FE8FF" }, 26, 11, "gem", "#17508C"),
        ["ef06"] = new("twinkle", new[] { "#FFFFFF", "#FFD6FF", "#B99BFF", "#FFCA4B" }, 60, 5, "star", "#2B0F63"),
        ["ef07"] = new("fall", new[] { "#FFD98A", "#FFB03D", "#FFFFFF" }, 46, 3, "", "#5C3A12"),
        ["ef08"] = new("mist", new[] { "#DFF7FF" }, 14, 70, "", "#1F5F7D"),
        ["ef09"] = new("bolt", new[] { "#FFFFFF", "#BFE4FF" }, 5, 0, "", "#2C4A78"),
        ["ef10"] = new("burst", new[] { "#FF5A1F", "#FFC53D", "#FFFFFF" }, 40, 5, "", "#6B1A0A"),
        ["ef11"] = new("rainbow", new[] { "#FF4F5E", "#FFD83D", "#5FDC6A", "#3CC4FF", "#D36BFF" }, 24, 5, "", "#4A2A8C"),
        ["ef12"] = new("mist", new[] { "#8DFF5A", "#3FBF4A" }, 16, 70, "", "#1C4A1A"),
        ["ef13"] = new("mist", new[] { "#6A2BD8", "#0A0418" }, 18, 80, "", "#120824"),
        ["ef14"] = new("dragon", new[] { "#FF3D16", "#FF9A32", "#FFE37A" }, 100, 11, "", "#3D070D"),
        ["ef41"] = new("fall", new[] { "#FFFFFF", "#E6F6FF" }, 60, 5, "snow", "#1F4F8F"),
        ["ef42"] = new("burst", new[] { "#FF4F5E", "#FFD83D", "#5FDC6A", "#3CC4FF", "#D36BFF" }, 70, 4, "", "#1A1450"),
        ["ef61"] = new("twinkle", new[] { "#FFE08A", "#FFFFFF", "#B9C4FF" }, 60, 6, "star", "#141247"),
        ["ef62"] = new("fall", new[] { "#FF6AA8", "#FFD83D", "#5FDC6A", "#3CC4FF", "#FF9640" }, 60, 6, "", "#5B2A86"),
        ["ef63"] = new("rainbow", new[] { "#FF4F5E", "#FFD83D", "#5FDC6A", "#3CC4FF", "#FF7AC8" }, 34, 8, "", "#1F5FA8"),
        ["ef64"] = new("rise", new[] { "#E0162F", "#FF7A2A", "#FFF0C0" }, 110, 9, "", "#4A0A1C"),
        ["ef65"] = new("twinkle", new[] { "#FFCA4B", "#FF5A4F", "#FFFFFF" }, 64, 7, "star", "#5E0C1F"),
        ["ef66"] = new("burst", new[] { "#FF2F3F", "#FFFFFF", "#FF8A8F" }, 70, 4, "", "#5A0716"),
        ["ef67"] = new("mist", new[] { "#7DF3FF", "#D8FBFF" }, 16, 72, "", "#0C6F8F"),
        ["ef15"] = new("rays", new[] { "#FFF3B0", "#FFFFFF" }, 24, 4, "", "#8A6414"),
    };

    /// <summary>Kartın efekt sırasındaki zemin rengi; efekt yoksa null.</summary>
    public static string? BackOf(string? id) => id != null && Specs.TryGetValue(id, out var s) ? s.Back : null;
    public static string? GlowOf(string? id) => id != null && Specs.TryGetValue(id, out var s) ? s.Colors[Math.Min(1, s.Colors.Length - 1)] : null;

    sealed class P { public double X, Y, S, A, R, Life, Sp, Vx, Vy; public Color C; }
    sealed class Bolt { public List<Point> Pts = new(); public double T = 1; public Color C; }

    static readonly Dictionary<Color, BitmapSource> Glows = new();
    readonly bool frozen;
    readonly List<P> ps = new();
    readonly List<Bolt> bolts = new();
    readonly List<(Point A, Point B, double W)> frost = new();
    Spec? e; string id = "ef00";
    double w, h, t, cx, cy; TimeSpan last; bool hooked;

    public double Corner { get; set; } = 20;

    public EffectLayer(string effectId, bool frozen = false)
    {
        this.frozen = frozen; IsHitTestVisible = false;
        Loaded += (_, _) => Hook();
        Unloaded += (_, _) => Unhook();
        SetEffect(effectId);
    }

    public void SetEffect(string? effectId)
    {
        id = effectId ?? "ef00"; e = Specs.TryGetValue(id, out var s) ? s : null;
        Reset(); if (IsLoaded) Hook(); InvalidateVisual();
    }

    void Hook()
    {
        if (e == null || frozen || !SystemParameters.ClientAreaAnimation) { Unhook(); return; }
        if (!hooked) { CompositionTarget.Rendering += Tick; hooked = true; }
    }
    void Unhook() { if (hooked) { CompositionTarget.Rendering -= Tick; hooked = false; } }
    void Tick(object? sender, EventArgs args)
    {
        var now = ((RenderingEventArgs)args).RenderingTime; var ms = (now - last).TotalMilliseconds;
        if (ms < 30 || !IsVisible) return;
        last = now; Step(Math.Min(3, ms / 16.7)); InvalidateVisual();
    }

    protected override Size MeasureOverride(Size a) => new(0, 0);
    protected override void OnRenderSizeChanged(SizeChangedInfo info) { base.OnRenderSizeChanged(info); Reset(); InvalidateVisual(); }

    static double Rnd => Random.Shared.NextDouble();
    static Color Col(string c) => (Color)ColorConverter.ConvertFromString(c);
    Color Pick() => Col(e!.Colors[Random.Shared.Next(e.Colors.Length)]);

    void Reset()
    {
        w = ActualWidth; h = ActualHeight; ps.Clear(); bolts.Clear(); frost.Clear(); t = 0;
        if (e == null || w < 4 || h < 4) return;
        cx = w * .8; cy = h * .4;
        int n = e.Kind == "bolt" ? 0 : frozen && e.Kind != "burst" ? (int)Math.Ceiling(e.Count * .45) : e.Count;
        for (int i = 0; i < n; i++) { var p = new P(); Spawn(p, true); ps.Add(p); }
        if (id == "ef08" || e.Shape == "flake") BuildFrost();
        if (e.Kind == "bolt" && frozen) { bolts.Add(NewBolt()); bolts.Add(NewBolt()); }
        else if (frozen || !SystemParameters.ClientAreaAnimation) for (int i = 0; i < (e.Kind == "burst" ? 14 : 34); i++) Step(1);
    }

    void BuildFrost()
    {
        foreach (var (ox, oy, dx, dy) in new[] { (0.0, 0.0, 1, 1), (w, 0.0, -1, 1), (0.0, h, 1, -1), (w, h, -1, -1) })
            for (int i = 0; i < 7; i++)
            {
                double a = (i + .5) / 7 * Math.PI / 2, L = Math.Min(w, h) * (.16 + Rnd * .3), ux = Math.Cos(a) * dx, uy = Math.Sin(a) * dy;
                frost.Add((new(ox, oy), new(ox + ux * L, oy + uy * L), 2.4));
                for (double q = .3; q < .95; q += .17)
                    foreach (int s in new[] { -1, 1 })
                    {
                        double b = Math.Atan2(uy, ux) + s * 1.05, l = L * .3 * (1 - q); var from = new Point(ox + ux * L * q, oy + uy * L * q);
                        frost.Add((from, new(from.X + Math.Cos(b) * l, from.Y + Math.Sin(b) * l), 1.3));
                    }
            }
    }

    void Spawn(P p, bool first)
    {
        p.X = Rnd * w; p.Y = Rnd * h; p.S = e!.Size * (.5 + Rnd); p.C = Pick(); p.A = Rnd * 6.3; p.R = (Rnd - .5) * .08; p.Life = first ? Rnd : 0; p.Sp = .6 + Rnd; p.Vx = p.Vy = 0;
        double m = Math.Min(w, h * 2);
        switch (e.Kind)
        {
            case "rainbow": p.Y = first ? Rnd * h : h + 10; break;
            case "fall": p.Y = first ? Rnd * h : -10; break;
            case "rise":
                double side = Rnd; p.S = m * (.05 + Rnd * .07);
                if (side < .62) { p.Y = h + p.S * .3; p.Vy = -(h / 110) * (.5 + Rnd); }
                else { p.X = side < .81 ? 0 : w; p.Y = h * (.15 + Rnd * .85); p.Vy = -(h / 130) * (.5 + Rnd); }
                break;
            case "dragon":
                bool left = Rnd < .5; p.X = left ? 0 : w; p.Y = h * (.55 + Rnd * .5); p.Vx = (left ? 1 : -1) * (w / 170) * (.5 + Rnd); p.Vy = -(h / 130) * Rnd; p.S = m * (.05 + Rnd * .09); break;
            case "burst":
                double a = Rnd * 6.3, v = 1 + Rnd * 4.5; p.X = cx; p.Y = cy; p.Vx = Math.Cos(a) * v; p.Vy = Math.Sin(a) * v; break;
        }
    }

    Bolt NewBolt()
    {
        var b = new Bolt { C = Pick() }; double bx = Rnd * w, by = -5; b.Pts.Add(new(bx, by));
        while (by < h + 5) { by += 12 + Rnd * 22; bx += (Rnd - .5) * 46; b.Pts.Add(new(bx, by)); }
        return b;
    }

    void Step(double d)
    {
        if (e == null || w < 4) return;
        t += d;
        if (e.Kind == "bolt")
        {
            if (Rnd < .035 * e.Count * d && bolts.Count < e.Count) bolts.Add(NewBolt());
            foreach (var b in bolts) b.T -= .055 * d;
            bolts.RemoveAll(b => b.T <= 0); return;
        }
        for (int i = 0; i < ps.Count; i++)
        {
            var p = ps[i]; p.A += p.R * d;
            switch (e.Kind)
            {
                case "rise": p.Y += p.Vy * d; p.X += Math.Sin(t / 14 + p.A * 3) * .5; p.Life += .017 * p.Sp * d; if (p.Life >= 1) Spawn(p, false); break;
                case "rainbow": p.Y -= p.Sp * d; if (p.Y < -12) Spawn(p, false); break;
                case "fall": p.Y += p.Sp * (e.Size < 5 ? 3 : 1.1) * d; p.X += Math.Sin(t / 30 + p.S) * .5; if (p.Y > h + 12) Spawn(p, false); break;
                case "mist": p.X += (p.Sp - .8) * .9 * d; if (p.X < -p.S) p.X = w + p.S; if (p.X > w + p.S) p.X = -p.S; break;
                case "twinkle": case "rays": p.Life += .012 * p.Sp * d; if (p.Life >= 1) Spawn(p, false); break;
                case "burst": case "dragon":
                    p.X += p.Vx * d; p.Y += p.Vy * d; p.Vy += (e.Kind == "burst" ? .05 : -.02) * d; p.Vx *= .985; p.Life += .014 * d;
                    if (p.Life >= 1) { if (e.Kind == "burst" && i == 0) { cx = Rnd * w; cy = Rnd * h * .7; } Spawn(p, false); }
                    break;
            }
        }
    }

    /// <summary>Yumuşak ışık lekesi; her renk için bir kez üretilir.</summary>
    static BitmapSource Glow(Color c)
    {
        if (Glows.TryGetValue(c, out var hit)) return hit;
        var b = new RadialGradientBrush(new GradientStopCollection { new(c, 0), new(Color.FromArgb(0x99, c.R, c.G, c.B), .35), new(Color.FromArgb(0, c.R, c.G, c.B), 1) });
        var v = new DrawingVisual(); using (var g = v.RenderOpen()) g.DrawRectangle(b, null, new Rect(0, 0, 64, 64));
        var r = new RenderTargetBitmap(64, 64, 96, 96, PixelFormats.Pbgra32); r.Render(v); r.Freeze();
        return Glows[c] = r;
    }
    static Brush Fill(Color c, double a = 1) { var b = new SolidColorBrush(Color.FromArgb((byte)(255 * Math.Clamp(a, 0, 1)), c.R, c.G, c.B)); b.Freeze(); return b; }
    static Pen Line(Color c, double a, double width) { var p = new Pen(Fill(c, a), width) { StartLineCap = PenLineCap.Round, EndLineCap = PenLineCap.Round, LineJoin = PenLineJoin.Round }; p.Freeze(); return p; }
    static void Leka(DrawingContext g, Color c, double x, double y, double rx, double ry, double a)
    {
        if (a <= .01) return; g.PushOpacity(Math.Min(1, a)); g.DrawImage(Glow(c), new Rect(x - rx, y - ry, rx * 2, ry * 2)); g.Pop();
    }
    static Geometry Star(double x, double y, double s, double rot, int n = 4, double inner = .28)
    {
        var geo = new StreamGeometry(); using (var c = geo.Open())
            for (int i = 0; i < n * 2; i++)
            {
                double a = i * Math.PI / n + rot, r = i % 2 == 1 ? s * inner : s; var p = new Point(x + Math.Sin(a) * r, y - Math.Cos(a) * r);
                if (i == 0) c.BeginFigure(p, true, true); else c.LineTo(p, true, false);
            }
        geo.Freeze(); return geo;
    }
    static Geometry Poly(IReadOnlyList<Point> pts)
    {
        var geo = new StreamGeometry(); using (var c = geo.Open()) { c.BeginFigure(pts[0], false, false); for (int i = 1; i < pts.Count; i++) c.LineTo(pts[i], true, true); }
        geo.Freeze(); return geo;
    }

    protected override void OnRender(DrawingContext g)
    {
        if (e == null || w < 4 || h < 4) return;
        g.PushClip(new RectangleGeometry(new Rect(0, 0, w, h), Corner, Corner));
        foreach (var (a, b, lw) in frost) g.DrawLine(Line(Col("#E4F8FF"), .5 + .18 * Math.Sin(t / 26 + a.X + b.Y), lw), a, b);
        if (e.Kind == "web") Web(g);
        if (e.Kind == "rainbow") Rainbow(g);
        if (e.Kind == "rays") Rays(g);
        if (e.Kind == "dragon") Scales(g);
        foreach (var b in bolts)
        {
            g.DrawRectangle(Fill(b.C, b.T * .13), null, new Rect(0, 0, w, h)); var geo = Poly(b.Pts);
            foreach (var (lw, al) in new[] { (16.0, .16), (7, .35), (2.4, 1) }) g.DrawGeometry(null, Line(b.C, b.T * al, lw), geo);
        }
        foreach (var p in ps) Draw(g, p);
        g.Pop();
    }

    void Draw(DrawingContext g, P p)
    {
        switch (e!.Kind)
        {
            case "rise": case "dragon":
                double k = Math.Min(1, p.Life * 1.15), z = p.S * (1.15 - k * .8);
                var c = Col(e.Colors[k < .3 ? 2 : k < .62 ? 1 : 0]);
                Leka(g, c, p.X, p.Y, z, z * 1.5, Math.Min(1, p.Life * 9) * (1 - k) * (e.Kind == "dragon" ? .5 : .68)); return;
            case "mist": Leka(g, p.C, p.X, p.Y, p.S, p.S, .24 + .12 * Math.Sin(t / 40 + p.S)); return;
            case "burst":
                Leka(g, p.C, p.X, p.Y, p.S * 3.2, p.S * 3.2, 1 - p.Life); g.DrawGeometry(Fill(Colors.White, 1 - p.Life), null, Star(p.X, p.Y, p.S * .7, p.A)); return;
            case "rainbow": Leka(g, p.C, p.X, p.Y, p.S * 3, p.S * 3, .9); g.DrawGeometry(Fill(p.C, .9), null, Star(p.X, p.Y, p.S, p.A)); return;
            case "fall":
                if (e.Shape == "snow") Leka(g, p.C, p.X, p.Y, p.S * 1.5, p.S * 1.5, .85);
                else if (e.Shape == "flake")
                {
                    var pen = Line(p.C, .85, Math.Max(1, p.S / 5));
                    for (int i = 0; i < 6; i++)
                    {
                        double a = i * Math.PI / 3 + p.A, ex = Math.Cos(a) * p.S, ey = Math.Sin(a) * p.S; g.DrawLine(pen, new(p.X, p.Y), new(p.X + ex, p.Y + ey));
                        foreach (double d in new[] { -.5, .5 }) g.DrawLine(pen, new(p.X + ex * .6, p.Y + ey * .6), new(p.X + ex * .6 + Math.Cos(a + d) * p.S * .35, p.Y + ey * .6 + Math.Sin(a + d) * p.S * .35));
                    }
                }
                else g.DrawRectangle(Fill(p.C, .85), null, new Rect(p.X - .9, p.Y - p.S * 3, 1.8, p.S * 5));
                return;
            default:
                double al = Math.Sin(Math.Min(1, p.Life) * Math.PI); bool gem = e.Shape == "gem"; double r = p.S * (gem ? 2.4 : 3);
                Leka(g, p.C, p.X, p.Y, r, r, al); g.DrawGeometry(Fill(p.C, al), null, Star(p.X, p.Y, p.S, gem ? p.A / 3 : 0, 4, gem ? .42 : .28));
                if (gem) g.DrawGeometry(Fill(Colors.White, al * .6), null, Star(p.X, p.Y, p.S * .45, p.A / 3, 4, .5)); return;
        }
    }

    void Web(DrawingContext g)
    {
        var pen = Line(Col("#E6DCFF"), .34 + Math.Sin(t / 40) * .1, 1.2); double L = Math.Min(w, h) * 1.05;
        foreach (var (ox, oy, dx, dy) in new[] { (w, 0.0, -1, 1), (0.0, h, 1, -1) })
        {
            Point At(double a, double q) => new(ox + dx * Math.Cos(a) * q, oy + dy * Math.Sin(a) * q);
            var geo = new StreamGeometry(); using (var c = geo.Open())
            {
                for (int i = 0; i <= 6; i++) { c.BeginFigure(new(ox, oy), false, false); c.LineTo(At(i / 6.0 * Math.PI / 2, L), true, false); }
                for (int r = 1; r <= 6; r++) for (int i = 0; i < 6; i++)
                    { double q = r / 6.3 * L, a = i / 6.0 * Math.PI / 2, b = (i + 1) / 6.0 * Math.PI / 2; c.BeginFigure(At(a, q), false, false); c.QuadraticBezierTo(At((a + b) / 2, q * .88), At(b, q), true, false); }
            }
            geo.Freeze(); g.DrawGeometry(null, pen, geo);
        }
        double x = w * .86, y = (Math.Sin(t / 60) * .5 + .5) * h * .55; g.DrawLine(Line(Col("#E6DCFF"), .8, 1.2), new(x, 0), new(x, y));
        var leg = Line(Col("#FF4F73"), .8, 2); foreach (int s in new[] { -1, 1 }) foreach (int k in new[] { -4, 1, 6 }) g.DrawLine(leg, new(x + s * 6, y + 7 + k / 2.0), new(x + s * 15, y + 7 + k * 1.6));
        g.DrawEllipse(Fill(Col("#120A22")), null, new(x, y + 7), 8, 8);
    }
    static Color Hue(double d) { d = (d % 360 + 360) % 360 / 60; double f = d - Math.Floor(d); double v = .96, lo = .2; double u = lo + (v - lo) * f, q = v - (v - lo) * f; var (r, g, b) = (int)d switch { 0 => (v, u, lo), 1 => (q, v, lo), 2 => (lo, v, u), 3 => (lo, q, v), 4 => (u, lo, v), _ => (v, lo, q) }; return Color.FromRgb((byte)(r * 255), (byte)(g * 255), (byte)(b * 255)); }
    void Rainbow(DrawingContext g)
    {
        var s = new GradientStopCollection(); for (int i = 0; i <= 6; i++) s.Add(new(Hue(i * 60 + t * 1.6), i / 6.0));
        var b = new LinearGradientBrush(s, 35); b.Freeze(); g.PushOpacity(.34); g.DrawRectangle(b, null, new Rect(0, 0, w, h)); g.Pop();
        g.DrawRoundedRectangle(null, new Pen(b, 8), new Rect(0, 0, w, h), Corner, Corner);
    }
    void Rays(DrawingContext g)
    {
        double L = w + h, ox = w / 2, oy = -h * .15;
        for (int i = 0; i < 14; i++)
        {
            double a = i * .449 + t / 420, a1 = a - .09, a2 = a + .09; var geo = new StreamGeometry();
            using (var c = geo.Open()) { c.BeginFigure(new(ox, oy), true, true); c.LineTo(new(ox + Math.Sin(a1) * L, oy + Math.Cos(a1) * L), false, false); c.LineTo(new(ox + Math.Sin(a2) * L, oy + Math.Cos(a2) * L), false, false); }
            geo.Freeze(); g.DrawGeometry(Fill(Col("#FFF3B0"), .1 + .06 * Math.Sin(t / 22 + i)), null, geo);
        }
    }
    void Scales(DrawingContext g)
    {
        var geo = new StreamGeometry(); using (var c = geo.Open())
            for (int r = 0; r * 16 < h + 20; r++) for (int i = -1; i * 26 < w + 26; i++) { double x = i * 26 + r % 2 * 13, y = r * 16; c.BeginFigure(new(x - 13, y), false, false); c.QuadraticBezierTo(new(x, y + 24), new(x + 13, y), true, false); }
        geo.Freeze(); g.DrawGeometry(null, Line(Col("#FFCA4B"), .16, 1.5), geo);
    }
}
