import rdata,warnings,json,math; warnings.filterwarnings("ignore")
import os; os.chdir("/tmp/k3/traitdata")
def L(f,n):
    d=rdata.read_rda(f"data/{f}.rda")[n]; d["k"]=d["Genus"].astype(str)+" "+d["Species"].astype(str); return d
A=L("an_age","an_age"); P=L("pantheria","pantheria"); M=L("amniota","amniota")
S="""Loxodonta africana|Afrika fili
Elephas maximus|Asya fili
Giraffa camelopardalis|Zürafa
Panthera leo|Aslan
Panthera tigris|Kaplan
Acinonyx jubatus|Çita
Ursus arctos|Boz ayı
Ursus maritimus|Kutup ayısı
Ailuropoda melanoleuca|Dev panda
Canis lupus|Kurt
Vulpes vulpes|Kızıl tilki
Equus caballus|At
Equus asinus|Eşek
Bos taurus|İnek
Ovis aries|Koyun
Capra hircus|Keçi
Sus scrofa|Yaban domuzu
Camelus dromedarius|Tek hörgüçlü deve
Camelus bactrianus|Çift hörgüçlü deve
Lama glama|Lama
Rangifer tarandus|Ren geyiği
Cervus elaphus|Kızıl geyik
Alces alces|Sığın geyiği
Hippopotamus amphibius|Su aygırı
Ceratotherium simum|Beyaz gergedan
Gorilla gorilla|Goril
Pan troglodytes|Şempanze
Pongo pygmaeus|Orangutan
Macropus rufus|Kızıl kanguru
Phascolarctos cinereus|Koala
Felis catus|Kedi
Canis familiaris|Köpek
Oryctolagus cuniculus|Tavşan
Lepus europaeus|Yaban tavşanı
Mus musculus|Ev faresi
Rattus norvegicus|Kahverengi sıçan
Cavia porcellus|Kobay
Mesocricetus auratus|Altın hamster
Erinaceus europaeus|Kirpi
Sciurus vulgaris|Kızıl sincap
Castor fiber|Avrupa kunduzu
Lutra lutra|Su samuru
Meles meles|Porsuk
Hystrix cristata|Oklu kirpi
Balaenoptera musculus|Mavi balina
Megaptera novaeangliae|Kambur balina
Orcinus orca|Katil balina
Tursiops truncatus|Şişe burunlu yunus
Physeter catodon|İspermeçet balinası
Phoca vitulina|Liman foku
Odobenus rosmarus|Mors
Zalophus californianus|Kaliforniya deniz aslanı
Crocuta crocuta|Benekli sırtlan
Equus burchellii|Ova zebrası
Tapirus terrestris|Güney Amerika tapiri
Myrmecophaga tridactyla|Dev karıncayiyen
Panthera pardus|Leopar
Panthera onca|Jaguar
Puma concolor|Puma
Procyon lotor|Rakun
Suricata suricatta|Mirket
Bison bison|Amerika bizonu
Syncerus caffer|Afrika mandası
Struthio camelus|Deve kuşu
Gallus gallus|Tavuk
Meleagris gallopavo|Hindi
Anas platyrhynchos|Yeşilbaş ördek
Cygnus olor|Kuğu
Aptenodytes forsteri|İmparator penguen
Aquila chrysaetos|Kaya kartalı
Columba livia|Kaya güvercini
Ciconia ciconia|Leylek
Pavo cristatus|Tavus kuşu
Bubo bubo|Puhu
Tyto alba|Peçeli baykuş
Falco peregrinus|Gökdoğan
Passer domesticus|Serçe
Hirundo rustica|Kır kırlangıcı
Phoenicopterus ruber|Flamingo
Dromaius novaehollandiae|Emu
Coturnix japonica|Japon bıldırcını
Diomedea exulans|Gezgin albatros
Chelonia mydas|Yeşil deniz kaplumbağası
Caretta caretta|Caretta caretta
Crocodylus niloticus|Nil timsahı
Varanus komodoensis|Komodo ejderi""".split("\n")
def v(d,k,c):
    r=d[d["k"]==k]; 
    x=[float(y) for y in r[c] if str(y) not in("nan","<NA>","None","") and float(y)>0] if len(r) else []; return sorted(x)[len(x)//2] if x else None
out=[]
for l in S:
    k,t=l.split("|"); f=lambda x:"-" if x is None else f"{x:g}"
    g=[v(A,k,"Gestation.Incubation..days."),v(P,k,"GestationLen_d"),v(M,k,"gestation_d"),v(M,k,"incubation_d")]; o=[v(A,k,"Maximum.longevity..yrs."),v(M,k,"maximum_longevity_y")]; w=[v(A,k,"Adult.weight..g."),v(P,k,"AdultBodyMass_g"),v(M,k,"adult_body_mass_g")]; b=[v(A,k,"Birth.weight..g."),v(P,k,"NeonateBodyMass_g"),v(M,k,"birth_or_hatching_weight_g")]; e=[v(M,k,"egg_mass_g")]
    out.append(dict(k=k,t=t,g=g,o=o,w=w,b=b,e=e)); print(t,"|",*map(f,g),"|",*map(f,o),"|",*map(f,w),"|",*map(f,b),"|",*map(f,e))
json.dump(out,open("/tmp/k3/hayvan.json","w"),ensure_ascii=False)
