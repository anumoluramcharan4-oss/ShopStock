import { useState } from 'react'
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native'
import { availability, type Batch } from './stock'

const url = process.env.EXPO_PUBLIC_SUPABASE_URL
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const demo = !url && !key
const sample = [
  { product: 'Oats · 500 g', place: 'shop', packs: 30, expires: '2099-12-31' },
  { product: 'Oats · 500 g', place: 'godown', packs: 8, expires: '2099-12-31' },
] as const

type Row = Batch & { product: string }

async function loadStock(email: string, password: string): Promise<Row[]> {
  if (!url?.startsWith('https://') || !key) throw Error()
  const auth = await fetch(url + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  })
  if (!auth.ok) throw Error()
  const session = await auth.json()
  const headers = { apikey: key, Authorization: 'Bearer ' + session.access_token }
  const owner = await fetch(url + '/rest/v1/shop_owner?select=id', { headers })
  if (!owner.ok || !(await owner.json()).length) throw Error()
  const stock = await fetch(url + '/rest/v1/batches?select=product,place,packs,expires&order=id', {
    headers: { ...headers, Prefer: 'count=exact' },
  })
  if (!stock.ok) throw Error()
  const rows = await stock.json()
  if (rows.length !== Number(stock.headers.get('content-range')?.split('/')[1])) throw Error()
  return rows
}

export default function App() {
  const [te, setTe] = useState(false)
  const t = (en: string, telugu: string) => te ? telugu : en
  const [rows, setRows] = useState<Row[] | null>(demo ? [...sample] : null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  const [product, select] = useState('')
  const [input, change] = useState('50')
  const products = [...new Set(rows?.map(row => row.product))]
  const current = product || products[0]
  const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10)
  const result = availability(rows?.filter(row => row.product === current) ?? [], input, today)

  async function signIn() {
    setBusy(true)
    setError(false)
    try {
      setRows(await loadStock(email, password))
      select('')
    } catch {
      setError(true)
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <StatusBar barStyle="dark-content" />
    <View style={s.line}>
      <Text style={s.brand}>{demo ? t('Sample shop','నమూనా దుకాణం') : t('Shop Stock','దుకాణం నిల్వలు')}</Text>
      <Pressable onPress={() => setTe(!te)} style={s.chip}><Text>{te ? 'English' : 'తెలుగు'}</Text></Pressable>
    </View>
    {!rows ? <>
      <Text style={s.title}>{t('Owner sign in','యజమాని లాగిన్')}</Text>
      <TextInput style={s.field} autoCapitalize="none" keyboardType="email-address" placeholder={t('Email','ఈమెయిల్')} value={email} onChangeText={setEmail}/>
      <TextInput style={s.field} secureTextEntry placeholder={t('Password','పాస్‌వర్డ్')} value={password} onChangeText={setPassword}/>
      <Pressable disabled={busy} style={s.green} onPress={signIn}><Text style={s.white}>{busy ? '…' : t('Sign in','లాగిన్ చేయండి')}</Text></Pressable>
      {error && <Text>{t('Check your internet connection and owner account.','ఇంటర్నెట్ కనెక్షన్, యజమాని ఖాతా తనిఖీ చేయండి.')}</Text>}
    </> : <>
      <Text style={s.title}>{t('Check stock','స్టాక్ చూడండి')}</Text>
      {products.length === 0 && <Text>{t('No batches recorded','స్టాక్ వివరాలు లేవు')}</Text>}
      <View style={s.wrap}>{products.map(name =>
        <Pressable key={name} onPress={() => select(name)} style={[s.chip, current === name && s.active]}>
          <Text>{demo ? t(name,'ఓట్స్ · 500 గ్రా') : name}</Text>
        </Pressable>)}</View>
      {!!current && <>
        <Text style={s.brand}>{t('Packs requested','కావాల్సిన ప్యాకెట్లు')}</Text>
        <TextInput style={s.field} value={input} keyboardType="number-pad" onChangeText={change}/>
        {result ? <>
          <View style={s.green}>
            <Text style={s.white}>{t('Available in shop','షాపులో అందుబాటులో')}</Text>
            <Text style={s.big}>{result.shop}</Text>
            <Text style={s.white}>{t('Shortage','తక్కువగా ఉన్నవి')} · {result.shortage}</Text>
          </View>
          {[[t('In godown','గోడౌన్‌లో ఉన్నవి'),result.godown],
            [t('Bring from godown','గోడౌన్ నుంచి తెప్పించాల్సినవి'),result.transfer],
            [t('Still needed after transfer','తెప్పించిన తర్వాత ఇంకా కావాల్సినవి'),result.order]
          ].map(([label,value]) => <View key={label} style={s.line}><Text style={s.label}>{label}</Text><Text style={s.brand}>{value}</Text></View>)}
          {result.dueToday > 0 && <Text>{t('Expiring today','ఈరోజు గడువు ముగిసేవి')} · {result.dueToday}</Text>}
        </> : <Text>{t('Enter a positive whole number.','ఒకటి లేదా అంతకంటే ఎక్కువ పూర్ణ సంఖ్య ఇవ్వండి.')}</Text>}
      </>}
      {!demo && <Pressable style={s.chip} onPress={() => setRows(null)}><Text>{t('Close stock view','స్టాక్ వివరాలు మూసివేయండి')}</Text></Pressable>}
    </>}
  </ScrollView>
}

const s = StyleSheet.create({
  page: {backgroundColor:'#F6F6F0'},
  content: {paddingHorizontal:22,paddingTop:55,paddingBottom:70,gap:16},
  line: {flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},
  wrap: {flexDirection:'row',flexWrap:'wrap',gap:8},
  title: {fontSize:32,fontWeight:'700',color:'#153F33'},
  brand: {fontSize:18,fontWeight:'700',color:'#153F33'},
  label: {fontSize:16,flex:1,color:'#234337'},
  chip: {padding:13,backgroundColor:'#E5EAE2',borderRadius:14},
  active: {backgroundColor:'#CFECA4'},
  field: {backgroundColor:'white',borderRadius:14,padding:15,fontSize:21,color:'#153F33'},
  green: {padding:22,backgroundColor:'#114C3D',borderRadius:20},
  white: {fontSize:18,color:'white'},
  big: {fontSize:56,fontWeight:'700',color:'#D5F3A9'},
})
