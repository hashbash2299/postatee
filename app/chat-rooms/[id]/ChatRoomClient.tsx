"use client"
import { useEffect, useState, useRef } from "react"
import { db, auth } from "@/lib/firebase"
import { collection, doc, getDoc, setDoc, deleteDoc, onSnapshot, addDoc, serverTimestamp, query, orderBy, updateDoc, increment } from "firebase/firestore"
import { onAuthStateChanged } from "firebase/auth"
import Link from "next/link"
import StoreBanner from "./StoreBanner"

const isOwnerRole = (role: any) => role === "owner" || role === "مالك"

const SEAT_FRAMES = [
  { id: "none", label: "عادي", class: "bg-white/20", price: 0 },
  { id: "gold", label: "👑 ذهبي", class: "bg-gradient-to-br from-yellow-400 to-yellow-600 shadow-[0_0_15px_rgba(234,179,8,0.5)]", price: 500 },
  { id: "fire", label: "🔥 ناري", class: "bg-gradient-to-br from-orange-500 to-red-600 shadow-[0_0_15px_rgba(239,68,68,0.6)] animate-pulse", price: 800 },
  { id: "ice", label: "❄️ ثلجي", class: "bg-gradient-to-br from-cyan-300 to-blue-500 shadow-[0_0_15px_rgba(6,182,212,0.6)]", price: 800 },
  { id: "rainbow", label: "🌈 قوس قزح", class: "bg-gradient-to-br from-pink-500 via-yellow-500 to-green-500 shadow-[0_0_20px_rgba(236,72,153,0.6)]", price: 1500 },
  { id: "diamond", label: "💎 ماسي", class: "bg-gradient-to-br from-white via-cyan-200 to-white shadow-[0_0_20px_rgba(255,255,255,0.8)]", price: 2000 },
]
const NAME_COLORS = [
  { id: "white", label: "أبيض", class: "text-white", price: 0 },
  { id: "gold", label: "ذهبي", class: "text-yellow-400 font-black", price: 300 },
  { id: "green", label: "أخضر نيون", class: "text-[#00E676] font-black", price: 300 },
  { id: "rainbow", label: "قوس قزح", class: "bg-gradient-to-r from-pink-500 via-yellow-400 to-cyan-400 bg-clip-text text-transparent font-black", price: 1000 },
]
const AVATAR_FRAMES = [
  { id: "none", class: "border-transparent" },
  { id: "gold_ring", class: "border-yellow-400 border-[3px] shadow-[0_0_12px_rgba(250,204,21,0.6)]" },
  { id: "green_neon", class: "border-[#00E676] border-[3px] shadow-[0_0_15px_rgba(0,230,118,0.7)]" },
  { id: "fire_ring", class: "border-orange-500 border-[3px] shadow-[0_0_15px_rgba(249,115,22,0.8)]" },
  { id: "rainbow_ring", class: "border-transparent ring-[3px] ring-pink-500" },
  { id: "diamond_ring", class: "border-white border-[3px] shadow-[0_0_20px_rgba(255,255,255,0.9)]" },
  { id: "king_frame", class: "border-yellow-300 border-[4px] shadow-[0_0_20px_rgba(250,204,21,0.9)]" },
]
const ENTRANCES: any = {
  none: null,
  fire_entry: { label: "دخول ناري 🔥", icon: "🔥", emojis: ["🔥","🔥","🧨","🔥","💥","🔥"], bg: "from-orange-500/40 via-red-500/20 to-transparent", text: "دخل الغرفة... الشاشة ولعت 🔥" },
  hearts: { label: "قلوب متطايرة ❤️", icon: "💕", emojis: ["❤️","💕","💖","❤️","💗","💕"], bg: "from-pink-500/40 via-rose-500/20 to-transparent", text: "دخل بالحب... قلوب في كل حتة ❤️" },
  gold_rain: { label: "مطر ذهب 💰", icon: "💸", emojis: ["💰","🪙","💸","💰","⭐","🪙"], bg: "from-yellow-500/40 via-amber-500/20 to-transparent", text: "دخل بالذهب... الكوينز نازلة 💰" },
  king_entry: { label: "دخول الملوك 👑", icon: "👑", emojis: ["👑","⭐","💎","👑","✨","👑"], bg: "from-yellow-400/40 via-amber-500/20 to-transparent", text: "ملك دخل الغرفة... قومو على حيلكم 👑" },
  legend: { label: "دخول أسطوري ⚡", icon: "⚡", emojis: ["⚡","🔥","💎","👑","🌟","⚡"], bg: "from-violet-500/40 via-yellow-400/20 to-transparent", text: "أسطورة دخلت... الكل يسكت ⚡" },
}
const EMOJIS = ["❤️","😂","😍","🔥","👏","🇸🇩","💚","😭"]
const AUCTION_SEATS: Record<number, number> = { 2: 500, 3: 300 }
const SUGGESTED_SONGS = [
  { title: "زنق - حلاوة", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { title: "حماسي - سوداني", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { title: "حنين - سوداني", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
]

function getYoutubeId(url:string){
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^?&/]+)/)
  return m ? m[1] : null
}

const musicCurrentRef = (roomId:string) => doc(db, "chatRooms", roomId, "music_current", "current")
const musicPlaylistCol = (roomId:string) => collection(db, "chatRooms", roomId, "music_playlist")
const musicPlaylistDoc = (roomId:string, songId:string) => doc(db, "chatRooms", roomId, "music_playlist", songId)

export default function ChatRoomClient({ id }: { id: string }) {
  const [room, setRoom] = useState<any>(null)
  const [user, setUser] = useState<any>(null)
  const [userProfile, setUserProfile] = useState<any>(null)
  const [seats, setSeats] = useState<Record<number, any>>({})
  const [messages, setMessages] = useState<any[]>([])
  const [onlineCount, setOnlineCount] = useState(0)
  const [joinedCount, setJoinedCount] = useState(0)
  const [text, setText] = useState("")
  const [isJoined, setIsJoined] = useState(false)
  const [showEmoji, setShowEmoji] = useState(false)
  const [myCoins, setMyCoins] = useState(1000)
  const [flying, setFlying] = useState<{id:number, emoji:string, left:number}[]>([])
  const [showAuction, setShowAuction] = useState<number | null>(null)
  const [legendEntry, setLegendEntry] = useState<any>(null)
  const [entranceEntry, setEntranceEntry] = useState<any>(null)
  const [showAd, setShowAd] = useState(true)

  const [music, setMusic] = useState<any>(null)
  const [playlist, setPlaylist] = useState<any[]>([])
  const [showMusicPanel, setShowMusicPanel] = useState(false)
  const [musicUrl, setMusicUrl] = useState("")
  const [musicTitle, setMusicTitle] = useState("")
  const [isLoop, setIsLoop] = useState(false)
  const [isShuffle, setIsShuffle] = useState(false)
  const [uploading, setUploading] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  // ✅ منع Loop + منع تكرار الدخول المميز
  const onlineKeyRef = useRef<string>("")
  const entranceShownRef = useRef<boolean>(false)

  useEffect(()=>{ return onAuthStateChanged(auth, setUser) },[])

  useEffect(()=>{
    if(!id) return
    const load = async () => {
      try{
        let snap = await getDoc(doc(db, "customRooms", id))
        if(snap.exists()){ setRoom({id: snap.id, ...snap.data()}); return }
        snap = await getDoc(doc(db, "chatRooms", id))
        if(snap.exists()){ setRoom({id: snap.id, ...snap.data()}); return }
        setRoom({ id, name: "مملكة القلوب", decoratedName: "مملكة القلوب ❤️", ownerUid: user?.uid })
      }catch{ setRoom({ id, name: "مملكة القلوب", decoratedName: "مملكة القلوب ❤️" }) }
    }
    load()
  },[id])

  useEffect(()=>{
    if(!user) return
    const unsub = onSnapshot(doc(db,"users",user.uid), s=>{ if(s.exists()){ setMyCoins(s.data().coins ?? 1000); setUserProfile(s.data()) } }, ()=>{})
    return ()=> unsub()
  },[user])

  useEffect(()=>{
    if(!id) return
    return onSnapshot(collection(db, `chatRooms/${id}/seats`), snap=>{
      const m:any={}; snap.docs.forEach(d=> m[Number(d.id)]=d.data()); setSeats(m)
    }, ()=>{})
  },[id])

  useEffect(()=>{
    if(!id) return
    return onSnapshot(musicCurrentRef(id), snap=>{
      if(snap.exists()) setMusic(snap.data())
      else setMusic(null)
    }, ()=> setMusic(null))
  },[id])

  useEffect(()=>{
    if(!id) return
    const q = query(musicPlaylistCol(id), orderBy("order","asc"))
    return onSnapshot(q, snap=> setPlaylist(snap.docs.map(d=>({id:d.id, ...d.data()}))), ()=> setPlaylist([]))
  },[id])

  useEffect(()=>{
    if(!music) { audioRef.current?.pause(); return }
    if(music.isPlaying && music.type !== "youtube"){
      if(audioRef.current){
        if(audioRef.current.src !== music.url) audioRef.current.src = music.url
        audioRef.current.play().catch(()=>{})
      }
    } else {
      audioRef.current?.pause()
    }
  },[music])

  // ✅ FIX الدخول المميز: ينتظر البروفايل، ويثبت مرة واحدة بس
  useEffect(()=>{
    if(!id || !user) return
    const p = userProfile || {}
    // لو البروفايل لسه ما اتحمل، استنى - ما تعمل Online فاضي
    if(!userProfile) return

    const isLegend = isOwnerRole(p?.role)
    const myEntrance = p?.entrance || "none"
    const key = `${p?.role}-${myEntrance}`
    const myRef = doc(db, `chatRooms/${id}/online/${user.uid}`)

    // لو نفس الـ role والـ entrance اتسجلوا قبل كده، ما تعيد
    if(onlineKeyRef.current !== key){
      onlineKeyRef.current = key
      setDoc(myRef, { uid:user.uid, joinedAt:serverTimestamp(), name:user.displayName, photo:user.photoURL || p?.avatar || "", role: p?.role || "member", isLegend, entrance: myEntrance }, { merge:true }).catch(()=>{})
    }

    const unsub = onSnapshot(collection(db, `chatRooms/${id}/online`), s=>{
      setOnlineCount(s.size); setJoinedCount(s.size)
      s.docChanges().forEach(change=>{
        if(change.type === "added" && change.doc.id !== user.uid){
          const d = change.doc.data()
          if(d.isLegend){ setLegendEntry(d); setTimeout(()=> setLegendEntry(null), 4500) }
          else if(d.entrance && d.entrance !== "none" && ENTRANCES[d.entrance]){ setEntranceEntry({...d, entranceData: ENTRANCES[d.entrance]}); setTimeout(()=> setEntranceEntry(null), 3500) }
        }
      })
    }, ()=>{})

    // ✅ دخولي أنا - مرة واحدة بس
    if(!entranceShownRef.current){
      entranceShownRef.current = true
      if(isLegend){ setLegendEntry({ name: user.displayName, role: p?.role, photo: user.photoURL }); setTimeout(()=> setLegendEntry(null), 4500) }
      else if(myEntrance !== "none" && ENTRANCES[myEntrance]){ setEntranceEntry({ name: user.displayName, photo: user.photoURL, entranceData: ENTRANCES[myEntrance] }); setTimeout(()=> setEntranceEntry(null), 3500) }
    }

    setIsJoined(true)
    return ()=>{ /* ما بنمسح هنا عشان ما يعمل خروج ودخول متكرر */ unsub() }
  },[id, user?.uid, userProfile?.role, userProfile?.entrance, userProfile])

  // ✅ امسح الـ Online لما تطلع من الصفحة بس
  useEffect(()=>{
    if(!id || !user) return
    const myRef = doc(db, `chatRooms/${id}/online/${user.uid}`)
    const handleLeave = ()=>{ deleteDoc(myRef).catch(()=>{}) }
    window.addEventListener("beforeunload", handleLeave)
    return ()=>{ window.removeEventListener("beforeunload", handleLeave); handleLeave() }
  },[id, user?.uid])

  useEffect(()=>{
    if(!id) return
    const q = query(collection(db, `chatRooms/${id}/messages`), orderBy("createdAt","asc"))
    return onSnapshot(q, snap=>{
      setMessages(snap.docs.map(d=>({id:d.id,...d.data()})))
      setTimeout(()=> scrollRef.current?.scrollTo(0, scrollRef.current.scrollHeight),100)
    }, ()=>{})
  },[id])

  const sendReaction = (emoji:string) => {
    const idR = Date.now() + Math.random()
    const left = 20 + Math.random()*60
    setFlying(prev=>[...prev, {id:idR, emoji, left}])
    setTimeout(()=> setFlying(prev=>prev.filter(f=>f.id!==idR)), 2500)
    addDoc(collection(db, `chatRooms/${id}/reactions`), { emoji, uid: user?.uid, createdAt: serverTimestamp() }).catch(()=>{})
  }

  useEffect(()=>{
    if(!id) return
    const q = query(collection(db, `chatRooms/${id}/reactions`), orderBy("createdAt","desc"))
    return onSnapshot(q, snap=>{
      snap.docs.slice(0,1).forEach(d=>{
        const data=d.data()
        if(data.uid !== user?.uid){
          const idR = Date.now()+Math.random()
          setFlying(prev=>[...prev, {id:idR, emoji:data.emoji, left: 20+Math.random()*60}])
          setTimeout(()=> setFlying(prev=>prev.filter(f=>f.id!==idR)),2500)
        }
      })
    }, ()=>{})
  },[id, user?.uid])

  const takeSeat = async (num:number) => {
    if(!user) return alert("سجل دخول أول")
    if(num===1 && room?.ownerUid !== user.uid) return alert("مقعد 1 محجوز لصاحب الغرفة 👑")
    const seat = seats[num]
    if(seat?.locked) return alert("المقعد مقفل 🔒")
    if(seat?.occupiedBy) return alert("المقعد مشغول")
    if(AUCTION_SEATS[num]){ setShowAuction(num); return }
    const myOld = Object.entries(seats).find(([_,v]:any)=> v.occupiedBy===user.uid)
    if(myOld) await deleteDoc(doc(db, `chatRooms/${id}/seats/${myOld[0]}`))
    await setDoc(doc(db, `chatRooms/${id}/seats/${num}`), { occupiedBy:user.uid, name:user.displayName||"سوداني", photo:userProfile?.avatar || user.photoURL||"", frame: userProfile?.seatFrame || "none", avatarFrame: userProfile?.avatarFrame || "none", nameColor: userProfile?.nameColor || "white", decoPrefix: userProfile?.decoPrefix || "", decoSuffix: userProfile?.decoSuffix || "", decoId: userProfile?.decoId || "none", entrance: userProfile?.entrance || "none", level: userProfile?.level || 1, role: userProfile?.role || "member", joinedAt:serverTimestamp() })
  }

  const buyAuctionSeat = async (num:number) => {
    const price = AUCTION_SEATS[num]
    if(myCoins < price) return alert(`كوينزك ${myCoins} ما كافية! تحتاج ${price}`)
    setMyCoins(c=>c-price)
    await updateDoc(doc(db,"users",user.uid), { coins: increment(-price) }).catch(()=>{})
    if(room?.ownerUid) await updateDoc(doc(db,"users",room.ownerUid), { coins: increment(price) }).catch(()=>{})
    const myOld = Object.entries(seats).find(([_,v]:any)=> v.occupiedBy===user.uid)
    if(myOld) await deleteDoc(doc(db, `chatRooms/${id}/seats/${myOld[0]}`))
    await setDoc(doc(db, `chatRooms/${id}/seats/${num}`), { occupiedBy:user.uid, name:user.displayName||"سوداني", photo:userProfile?.avatar || user.photoURL||"", isAuction:true, price, frame: userProfile?.seatFrame || "gold", avatarFrame: userProfile?.avatarFrame || "none", nameColor: userProfile?.nameColor || "gold", decoPrefix: userProfile?.decoPrefix || "", decoSuffix: userProfile?.decoSuffix || "", decoId: userProfile?.decoId || "none", entrance: userProfile?.entrance || "none", level: userProfile?.level || 1, role: userProfile?.role || "member", joinedAt:serverTimestamp() })
    await addDoc(collection(db, `chatRooms/${id}/messages`), { text:`💰 ${user.displayName} اشترى مقعد ${num} بـ ${price} كوينز`, isSystem:true, createdAt:serverTimestamp() })
    setShowAuction(null)
  }

  const leaveSeat = async (num:number) => {
    const seat=seats[num]
    if(seat?.occupiedBy!==user?.uid && room?.ownerUid!==user?.uid) return
    await deleteDoc(doc(db, `chatRooms/${id}/seats/${num}`))
  }

  const sendMessage = async () => {
    if(!text.trim()||!user) return
    await addDoc(collection(db, `chatRooms/${id}/messages`), { text:text.trim(), uid:user.uid, displayName:user.displayName||"سوداني", photo:userProfile?.avatar || user.photoURL, nameColor: userProfile?.nameColor || "white", decoPrefix: userProfile?.decoPrefix || "", decoSuffix: userProfile?.decoSuffix || "", role: userProfile?.role || "member", createdAt:serverTimestamp() })
    setText("")
  }

  const isRoomOwner = room?.ownerUid===user?.uid

  const addToPlaylist = async (url:string, title:string, autoPlay=false) => {
    if(!isRoomOwner) return
    if(!url) return alert("حط رابط")
    const ytId = getYoutubeId(url)
    const type = ytId ? "youtube" : "mp3"
    const finalUrl = ytId ? `https://www.youtube.com/embed/${ytId}?autoplay=1` : url
    const docRef = await addDoc(musicPlaylistCol(id), {
      url: finalUrl, rawUrl: url, ytId, type, title: title || "أغنية", order: playlist.length + 1, addedBy: user.uid, addedAt: serverTimestamp()
    })
    setMusicUrl(""); setMusicTitle("")
    if(autoPlay || playlist.length === 0){
      await playFromPlaylist({id: docRef.id, url: finalUrl, rawUrl: url, ytId, type, title: title || "أغنية"}, playlist.length)
    }
  }

  // ✅ NEW: رفع MP3 من الجهاز - الأدمن بس
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if(!file) return
    if(!isRoomOwner) return alert("المالك بس بيضيف أغاني")
    if(!file.type.startsWith("audio")) return alert("اختار ملف صوتي MP3")
    // Firestore ما بيقبل ملف أكبر من 1MB كـ DataURL، نبهو
    if(file.size > 900 * 1024) return alert("الملف كبير شديد، اختار ملف أقل من 900KB عشان يشتغل للكل. لو داير ملفات كبيرة، قول لي نربط Firebase Storage")
    setUploading(true)
    const reader = new FileReader()
    reader.onload = async () => {
      try{
        const dataUrl = reader.result as string
        const title = musicTitle || file.name.replace(/\.[^/.]+$/, "")
        const docRef = await addDoc(musicPlaylistCol(id), {
          url: dataUrl, rawUrl: dataUrl, ytId: null, type: "mp3", title, order: playlist.length + 1, addedBy: user.uid, addedAt: serverTimestamp(), isLocalFile: true
        })
        setMusicTitle("")
        if(playlist.length === 0){
          await playFromPlaylist({id: docRef.id, url: dataUrl, rawUrl: dataUrl, ytId: null, type: "mp3", title}, playlist.length)
        } else {
          alert(`تم رفع: ${title} ✅`)
        }
      }catch(err){ alert("فشل الرفع، جرب ملف أصغر") }
      setUploading(false)
    }
    reader.readAsDataURL(file)
    e.target.value = ""
  }

  const playFromPlaylist = async (song:any, index:number) => {
    if(!isRoomOwner) return
    await setDoc(musicCurrentRef(id), {
      url: song.url, rawUrl: song.rawUrl, ytId: song.ytId || null, type: song.type, title: song.title, isPlaying: true, currentId: song.id, currentIndex: index, playedBy: user.uid, playedByName: user.displayName, startedAt: serverTimestamp()
    })
  }

  const playNext = async () => {
    if(!isRoomOwner) return
    if(playlist.length === 0) return
    let nextIndex = 0
    if(isShuffle){ nextIndex = Math.floor(Math.random() * playlist.length) }
    else {
      const cur = music?.currentIndex ?? -1
      nextIndex = cur + 1
      if(nextIndex >= playlist.length){ if(isLoop) nextIndex = 0; else { await stopMusic(); return } }
    }
    await playFromPlaylist(playlist[nextIndex], nextIndex)
  }

  const playPrev = async () => {
    if(!isRoomOwner) return
    const cur = music?.currentIndex ?? 0
    const prevIndex = cur - 1 < 0 ? playlist.length - 1 : cur - 1
    if(playlist[prevIndex]) await playFromPlaylist(playlist[prevIndex], prevIndex)
  }

  const togglePlay = async () => {
    if(!isRoomOwner || !music) return
    await updateDoc(musicCurrentRef(id), { isPlaying: !music.isPlaying })
  }

  const stopMusic = async () => {
    if(!isRoomOwner) return
    await deleteDoc(musicCurrentRef(id))
  }

  const removeFromPlaylist = async (songId:string) => {
    if(!isRoomOwner) return
    if(music?.currentId === songId) await stopMusic()
    await deleteDoc(musicPlaylistDoc(id, songId))
  }

  const clearPlaylist = async () => {
    if(!isRoomOwner) return
    if(!confirm("امسح كل القائمة؟")) return
    for(const s of playlist){ await deleteDoc(musicPlaylistDoc(id, s.id)) }
    await stopMusic()
  }

  const onAudioEnded = async () => { if(isRoomOwner) await playNext() }
  const getAvatarClass = (avatarFrameId:string) => AVATAR_FRAMES.find(f=>f.id===avatarFrameId)?.class || "border-transparent"

  const renderSeat = (num:number) => {
    const s=seats[num]; const isMe=s?.occupiedBy===user?.uid; const isAuction = !!AUCTION_SEATS[num]
    const frame = SEAT_FRAMES.find(f=> f.id === s?.frame) || SEAT_FRAMES[0]
    const nameColor = NAME_COLORS.find(c=> c.id === s?.nameColor) || NAME_COLORS[0]
    const isLegendSeat = isOwnerRole(s?.role)
    if(s?.locked) return <div key={num} className="flex flex-col items-center gap-0.5"><div className="w-[46px] h-[46px] rounded-full bg-white/10 flex items-center justify-center text-[15px]">🔒</div><span className="text-[10px] font-bold">{num}</span></div>
    if(s?.occupiedBy) return (
      <div key={num} onClick={()=> isMe||isRoomOwner?leaveSeat(num):{}} className="flex flex-col items-center gap-0.5 relative cursor-pointer">
        {num===1 && <span className="absolute -top-1 -right-1 z-10 text-[8px] bg-yellow-400 text-black rounded-full w-4 h-4 flex items-center justify-center font-black">👑</span>}
        {s.isAuction && <span className="absolute -top-1.5 left-0 z-10 bg-yellow-500 text-black text-[6px] font-black px-1 rounded-full">💰</span>}
        {isLegendSeat && <span className="absolute -top-1 -left-1 z-10 text-[10px]">✨</span>}
        {s.entrance && s.entrance !== "none" && <span className="absolute -top-1.5 -left-1 z-10 text-[10px]">{ENTRANCES[s.entrance]?.icon || "⚡"}</span>}
        <div className={`w-[50px] h-[50px] rounded-full p-[2px] ${frame.class} ${isMe ? "ring-2 ring-[#00E676]" : ""} ${isLegendSeat ? "ring-2 ring-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.7)]" : ""}`}>
          <div className={`w-full h-full rounded-full overflow-hidden border ${getAvatarClass(s.avatarFrame || "none")}`}>
            <img src={s.photo||`https://i.pravatar.cc/100?u=${s.occupiedBy}`} className="w-full h-full rounded-full object-cover bg-[#1A2E35]" />
          </div>
        </div>
        <span className={`text-[9px] font-bold truncate max-w-[56px] ${nameColor.class}`}>{s.decoPrefix || ""}{s.name?.slice(0,5)}{s.decoSuffix || ""}{num===1?"👑":""}</span>
        {s.level && <span className="text-[7px] bg-white/10 px-1 py-0 rounded-full font-black">Lv.{s.level} {isOwnerRole(s.role) ? "👑" : ""}</span>}
      </div>
    )
    return (
      <div key={num} onClick={()=>takeSeat(num)} className="flex flex-col items-center gap-0.5 cursor-pointer relative">
        {isAuction && <span className="absolute -top-1.5 z-10 bg-yellow-500 text-black text-[7px] font-black px-1 py-0 rounded-full">💰 {AUCTION_SEATS[num]}</span>}
        <div className={`w-[46px] h-[46px] rounded-full bg-white/[0.04] border border-dashed flex items-center justify-center ${isAuction?"border-yellow-400/50":"border-white/15"} hover:border-[#00E676]/50`}><span className="text-white/30 text-[15px]">🪑</span></div>
        <span className="text-[10px] font-bold text-white/50">{num===1?"المالك":num}</span>
      </div>
    )
  }

  if(!room) return <div className="min-h-screen bg-[#0B1416] flex items-center justify-center text-white">تحميل...</div>

  return (
    <div className="h-[100dvh] flex flex-col text-white relative overflow-hidden">
      <div className="absolute inset-0"><div className="absolute inset-0 bg-gradient-to-b from-[#0F2A2E] via-[#122025] to-[#0B1416]" /><div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-[#00E676]/10 rounded-full blur-[80px]" /><div className="absolute bottom-0 right-0 w-[400px] h-[400px] bg-orange-500/10 rounded-full blur-[90px]" /></div>

      {legendEntry && (
        <div className="fixed inset-0 z-[200] pointer-events-none flex items-center justify-center">
          <div className="absolute inset-0 bg-gradient-to-br from-[#00E676]/30 via-yellow-400/20 to-transparent animate-pulse" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,230,118,0.3),transparent_70%)]" />
          <div className="absolute inset-0 overflow-hidden">{[...Array(18)].map((_,i)=>(<div key={i} className="absolute text-[22px] animate-[flyUp_3s_ease-out_forwards]" style={{ left: `${(i*53)%100}%`, top: `${60 + (i%3)*15}%` }}>{["⭐","🔥","💚","❤️","👑","✨"][i%6]}</div>))}</div>
          <div className="relative text-center animate-[scaleUp_0.5s_ease-out]"><div className="text-[70px] animate-bounce">👑</div><h1 className="text-[28px] font-black bg-gradient-to-r from-yellow-300 via-green-400 to-yellow-300 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(0,230,118,0.8)]">{legendEntry.name}</h1><p className="text-[18px] font-black text-white mt-1 drop-shadow">ملك المنصة دخل الغرفة... الشاشة ولعت 🔥</p><p className="text-[13px] text-white/80 mt-2">🇸🇩 هيبة وحضور • مالك الموقع</p></div>
          <style>{`@keyframes scaleUp{0%{transform:scale(0.5);opacity:0}100%{transform:scale(1);opacity:1}}`}</style>
        </div>
      )}
      {entranceEntry && !legendEntry && (
        <div className="fixed inset-0 z-[200] pointer-events-none flex items-center justify-center">
          <div className={`absolute inset-0 bg-gradient-to-br ${entranceEntry.entranceData.bg} animate-pulse`} />
          <div className="absolute inset-0 overflow-hidden">{entranceEntry.entranceData.emojis.map((e:string,i:number)=>(<div key={i} className="absolute text-[26px] animate-[flyUp_3s_ease-out_forwards]" style={{ left: `${(i*47)%100}%`, top: `${60 + (i%3)*15}%` }}>{e}</div>))}</div>
          <div className="relative text-center animate-[scaleUp_0.5s_ease-out]"><div className="text-[70px] animate-bounce">{entranceEntry.entranceData.icon}</div><h1 className="text-[26px] font-black text-white drop-shadow-[0_0_20px_rgba(255,255,255,0.8)]">{entranceEntry.name}</h1><p className="text-[16px] font-black text-white mt-1 drop-shadow">{entranceEntry.entranceData.text}</p><p className="text-[12px] text-white/80 mt-2">✨ {entranceEntry.entranceData.label}</p></div>
          <style>{`@keyframes scaleUp{0%{transform:scale(0.5);opacity:0}100%{transform:scale(1);opacity:1}}`}</style>
        </div>
      )}

      <div className="absolute inset-0 pointer-events-none z-[50] overflow-hidden">
        {flying.map(f=> <div key={f.id} className="absolute bottom-[180px] text-[38px] animate-[flyUp_2.5s_ease-out_forwards]" style={{ left: `${f.left}%` }}>{f.emoji}</div>)}
        <style>{`@keyframes flyUp { 0%{ transform: translateY(0) scale(0.5); opacity:0 } 20%{ opacity:1 } 100%{ transform: translateY(-400px) scale(1.4); opacity:0 } }`}</style>
      </div>

      <div className="relative z-10 bg-black/20 backdrop-blur p-3 flex items-center justify-between border-b border-white/5 shrink-0">
        <div className="flex items-center gap-2"><Link href="/chat-rooms" className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">✕</Link><button className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">↗️</button></div>
        <div className="flex items-center gap-2 flex-1 justify-center">
          <button onClick={()=>!isJoined&&setIsJoined(true)} className={`w-8 h-8 rounded-full flex items-center justify-center font-black ${isJoined?"bg-white/20":"bg-[#00E676] text-black"}`}>+</button>
          <div className="text-center"><h2 className="font-black text-[14px] truncate max-w-[160px]">{room.decoratedName||room.name}</h2><p className="text-[10px] text-white/60">{joinedCount} الأعضاء • 🟢 {onlineCount} • 💰 {myCoins}</p></div>
        </div>
        <div className="flex items-center gap-1.5">
          {isRoomOwner && <button onClick={()=>setShowMusicPanel(true)} className={`w-8 h-8 rounded-full flex items-center justify-center text-[14px] relative ${music?.isPlaying ? "bg-[#00E676] text-black animate-pulse" : "bg-white/10"}`}>🎵{playlist.length>0 && <span className="absolute -top-1 -right-1 bg-violet-500 text-white text-[8px] w-4 h-4 rounded-full flex items-center justify-center font-black">{playlist.length}</span>}</button>}
          <div className="bg-white/10 px-2.5 py-1 rounded-full text-[11px]">🏆</div>
        </div>
      </div>

      <div className="relative z-10 p-2.5 px-3 shrink-0"><div className="grid grid-cols-4 gap-y-2.5 gap-x-2">{[1,2,3,4,5,6,7,8,9,10,11,12].map(renderSeat)}</div></div>

      {music && (
        <div className="relative z-10 mx-3 mb-2 shrink-0">
          <div className="bg-gradient-to-r from-violet-900/80 to-[#122025] border border-violet-500/30 rounded-[16px] overflow-hidden">
            <div className="flex items-center gap-3 p-2.5">
              <div className={`w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center text-[18px] shrink-0 ${music.isPlaying ? "animate-spin" : ""}`} style={{animationDuration: "3s"}}>🎵</div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-black truncate">{music.isPlaying ? "🔊" : "⏸️"} {music.title}</p>
                <p className="text-[10px] text-white/50 truncate">{(music.currentIndex ?? 0) + 1} / {playlist.length} • شغّلها المالك {music.playedByName || ""} {isLoop ? "• 🔁 تكرار" : ""} {isShuffle ? "• 🔀 عشوائي" : ""}</p>
              </div>
              {isRoomOwner ? (
                <div className="flex gap-1 shrink-0">
                  <button onClick={playPrev} className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-[12px]">⏮️</button>
                  <button onClick={togglePlay} className="w-8 h-8 bg-white rounded-full flex items-center justify-center text-black text-[14px]">{music.isPlaying ? "⏸️" : "▶️"}</button>
                  <button onClick={playNext} className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center text-[12px]">⏭️</button>
                  <button onClick={()=>setShowMusicPanel(true)} className="w-8 h-8 bg-violet-500/30 rounded-full flex items-center justify-center text-[12px]">📋</button>
                </div>
              ) : (
                <button onClick={()=>setShowMusicPanel(true)} className="text-[10px] bg-white/10 px-2 py-1 rounded-full shrink-0">📋 القائمة ({playlist.length})</button>
              )}
            </div>
            {music.type === "youtube" && music.isPlaying && (
              <iframe src={music.url} className="w-full h-0 opacity-0 pointer-events-none" allow="autoplay" />
            )}
            <div className="h-[3px] bg-white/10"><div className="h-full bg-violet-500 transition-all" style={{width: playlist.length ? `${(((music.currentIndex ?? 0)+1)/playlist.length)*100}%` : "0%"}} /></div>
          </div>
        </div>
      )}

      {showAd && (
        <div className="relative z-10 mx-3 mb-2 shrink-0">
          <div className="bg-gradient-to-r from-[#1A2E35] to-[#122025] border border-white/10 rounded-[16px] overflow-hidden">
            <div className="flex items-center gap-3 p-2.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center text-[20px] shrink-0">📢</div>
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-black truncate">🔥 عرض اليوم - اشحن 5000 كوينز وخد 1000 هدية</p>
                <p className="text-[10px] text-white/50 truncate">اضغط هنا للشحن • الدفع عبر بنكك / رصيد</p>
              </div>
              <Link href="/profile" className="bg-yellow-500 text-black text-[11px] font-black px-3 py-2 rounded-full shrink-0">اشحن</Link>
              <button onClick={()=>setShowAd(false)} className="text-white/40 text-[12px] px-1">✕</button>
            </div>
            <div className="h-[3px] bg-white/5"><div className="h-full w-2/3 bg-yellow-500" /></div>
          </div>
        </div>
      )}

      <StoreBanner />

      <div className="relative z-10 flex justify-center gap-2 mb-1.5 shrink-0">
        {["🔥","❤️","🎉","👏","🇸🇩"].map(e=> <button key={e} onClick={()=>sendReaction(e)} className="w-8 h-8 bg-white/10 rounded-full text-[16px] hover:bg-white/20 active:scale-125 transition">{e}</button>)}
      </div>

      <div className="relative z-10 mx-3 bg-white/5 backdrop-blur border border-white/10 rounded-2xl p-2.5 text-[11px] text-white/70 text-center shrink-0">💬 ممنوع الإساءة - خليك محترم • استمتع بالونسة السودانية 🇸🇩</div>

      <div ref={scrollRef} className="relative z-10 flex-1 overflow-auto p-3 space-y-2 mt-2 min-h-0">
        {messages.length === 0 && (
          <div className="text-center text-white/30 text-[12px] py-6">
            <p className="text-[30px]">💬</p>
            <p className="mt-1 font-bold">لسه مافي رسائل - كن أول من يبدأ الونسة!</p>
          </div>
        )}
        {messages.slice(-50).map(m=> m.isSystem ? <div key={m.id} className="flex items-center gap-2 text-[12px] text-white/60 bg-white/5 w-fit px-3 py-1.5 rounded-full"><span>👋</span><p>{m.text}</p></div> : (
          <div key={m.id} className="flex gap-2"><img src={m.photo||`https://i.pravatar.cc/100?u=${m.uid}`} className="w-7 h-7 rounded-full shrink-0" /><div className="bg-white/10 rounded-2xl px-3 py-1.5 max-w-[80%]"><span className={`text-[11px] font-black ${isOwnerRole(m.role) ? "text-yellow-400" : "text-[#00E676]"}`}>{m.decoPrefix || ""}{m.displayName}{m.decoSuffix || ""}{isOwnerRole(m.role) ? " 👑" : ""}:</span><span className="text-[13px] ml-1 break-words">{m.text}</span></div></div>
        ))}
      </div>

      <div className="relative z-10 bg-black/40 backdrop-blur border-t border-white/10 p-2.5 flex items-center gap-2 shrink-0">
        <button className="w-10 h-10 shrink-0 bg-gradient-to-br from-cyan-400 to-blue-500 rounded-full flex items-center justify-center text-[18px]">🎁</button>
        <button className="w-10 h-10 shrink-0 bg-white/10 rounded-full flex items-center justify-center text-[18px]">🌹</button>
        <div className="flex-1 min-w-0 bg-white/10 rounded-full flex items-center px-3">
          <input value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendMessage()} placeholder="قول حاجة..." className="flex-1 min-w-0 bg-transparent py-2.5 text-[14px] outline-none" />
          <button onClick={()=>setShowEmoji(!showEmoji)} className="text-[20px] shrink-0 ml-1">😊</button>
        </div>
        <button className="w-10 h-10 shrink-0 bg-white/10 rounded-full flex items-center justify-center text-[18px]">🎙️</button>
        <button onClick={sendMessage} className="w-10 h-10 shrink-0 bg-[#00E676] rounded-full flex items-center justify-center text-black font-black">➤</button>
      </div>

      {showMusicPanel && (
        <div className="fixed inset-0 bg-black/70 z-[150] flex items-end justify-center p-4" onClick={()=>setShowMusicPanel(false)}>
          <div onClick={e=>e.stopPropagation()} className="bg-[#122025] rounded-[24px] p-5 w-full max-w-[420px] border border-white/10 max-h-[85vh] overflow-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-black text-[16px]">🎵 قائمة التشغيل {playlist.length > 0 && `(${playlist.length})`}</h3>
              <button onClick={()=>setShowMusicPanel(false)} className="w-8 h-8 bg-white/10 rounded-full">✕</button>
            </div>
            {isRoomOwner && (
              <>
                <div className="flex gap-2 mb-4">
                  <button onClick={playPrev} className="flex-1 bg-white/10 py-3 rounded-full font-black">⏮️ السابق</button>
                  <button onClick={togglePlay} className="flex-1 bg-[#00E676] text-black py-3 rounded-full font-black">{music?.isPlaying ? "⏸️ وقف" : "▶️ شغل"}</button>
                  <button onClick={playNext} className="flex-1 bg-white/10 py-3 rounded-full font-black">التالي ⏭️</button>
                </div>
                <div className="flex gap-2 mb-4">
                  <button onClick={()=>setIsLoop(!isLoop)} className={`flex-1 py-2.5 rounded-full font-black text-[12px] ${isLoop ? "bg-violet-500 text-white" : "bg-white/10"}`}>🔁 تكرار {isLoop ? "مفعل" : "متوقف"}</button>
                  <button onClick={()=>setIsShuffle(!isShuffle)} className={`flex-1 py-2.5 rounded-full font-black text-[12px] ${isShuffle ? "bg-violet-500 text-white" : "bg-white/10"}`}>🔀 عشوائي {isShuffle ? "مفعل" : "متوقف"}</button>
                  <button onClick={clearPlaylist} className="flex-1 py-2.5 rounded-full font-black text-[12px] bg-red-500/20 text-red-400">🗑️ مسح الكل</button>
                </div>
                <div className="space-y-2 bg-white/5 rounded-2xl p-3 mb-4">
                  <p className="text-[12px] font-black">+ أضف أغنية للقائمة</p>
                  <input value={musicUrl} onChange={e=>setMusicUrl(e.target.value)} placeholder="رابط يوتيوب أو MP3" className="w-full bg-white/10 rounded-xl px-4 py-3 text-[13px] outline-none" />
                  <input value={musicTitle} onChange={e=>setMusicTitle(e.target.value)} placeholder="اسم الأغنية (اختياري)" className="w-full bg-white/10 rounded-xl px-4 py-3 text-[13px] outline-none" />
                  <div className="flex gap-2">
                    <button onClick={()=>addToPlaylist(musicUrl, musicTitle, false)} className="flex-1 bg-white/10 py-3 rounded-full font-black text-[13px]">+ أضف للقائمة</button>
                    <button onClick={()=>addToPlaylist(musicUrl, musicTitle, true)} className="flex-1 bg-[#00E676] text-black py-3 rounded-full font-black text-[13px]">▶️ أضف وشغّل طوالي</button>
                  </div>
                  {/* ✅ رفع من الجهاز */}
                  <input ref={fileInputRef} type="file" accept="audio/*,.mp3" onChange={handleFileUpload} className="hidden" />
                  <button onClick={()=>fileInputRef.current?.click()} disabled={uploading} className="w-full bg-violet-500 py-3 rounded-full font-black text-[13px] disabled:opacity-50">
                    {uploading ? "جارٍ الرفع... ⏳" : "📁 ارفع MP3 من جهازك"}
                  </button>
                  <p className="text-[10px] text-white/40 text-center">الملف لازم يكون أقل من 900KB عشان يشتغل لكل الناس - لو داير ملفات كبيرة قول لي نربط Storage</p>
                </div>
                <div className="mb-4">
                  <p className="text-[12px] font-black mb-2">🎧 مقترحة - دوس عشان تضيف</p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {SUGGESTED_SONGS.map((s,i)=>(
                      <button key={i} onClick={()=>addToPlaylist(s.url, s.title)} className="shrink-0 bg-white/10 px-3 py-2 rounded-full text-[11px] font-bold">+ {s.title}</button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <div className="space-y-2">
              <p className="text-[12px] font-black text-white/60">📋 القائمة الحالية</p>
              {playlist.length === 0 && <p className="text-center text-white/40 py-6 text-[13px]">القائمة فاضية<br/>{isRoomOwner ? "أضف أغاني فوق" : "المالك لسه ما أضاف أغاني"}</p>}
              {playlist.map((s,i)=>(
                <div key={s.id} className={`flex items-center gap-3 rounded-xl p-3 ${music?.currentId===s.id ? "bg-violet-500/20 border border-violet-500/40" : "bg-white/5"}`}>
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-black shrink-0 ${music?.currentId===s.id ? "bg-violet-500" : "bg-white/10"}`}>{music?.currentId===s.id && music?.isPlaying ? "🎵" : i+1}</div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-bold truncate">{s.title} {s.isLocalFile ? "📁" : ""}</p>
                    <p className="text-[10px] text-white/40">{s.type === "youtube" ? "YouTube" : s.isLocalFile ? "من الجهاز" : "MP3"} {music?.currentId===s.id ? "• شغالة هسي" : ""}</p>
                  </div>
                  {isRoomOwner && (
                    <div className="flex gap-1 shrink-0">
                      <button onClick={()=>playFromPlaylist(s,i)} className="w-8 h-8 bg-[#00E676] text-black rounded-full flex items-center justify-center text-[12px]">▶️</button>
                      <button onClick={()=>removeFromPlaylist(s.id)} className="w-8 h-8 bg-red-500/20 rounded-full flex items-center justify-center text-[12px]">🗑️</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <audio ref={audioRef} loop={false} onEnded={onAudioEnded} className="hidden" />

      {showAuction && (
        <div className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-6" onClick={()=>setShowAuction(null)}>
          <div onClick={e=>e.stopPropagation()} className="bg-[#122025] rounded-[24px] p-6 w-full max-w-[320px] text-center border border-yellow-400/30">
            <div className="text-[50px]">💰</div><h3 className="font-black text-[18px] mt-2">مزاد مقعد {showAuction}</h3>
            <p className="text-[13px] text-white/60 mt-1">مقعد VIP - السعر {AUCTION_SEATS[showAuction]} كوينز<br/>كوينزك: {myCoins} • الفلوس بتمشي لصاحب الغرفة</p>
            <button onClick={()=>buyAuctionSeat(showAuction)} className="w-full mt-4 bg-yellow-500 text-black font-black py-3.5 rounded-full">اشتري الآن - {AUCTION_SEATS[showAuction]} 💰</button>
            <button onClick={()=>setShowAuction(null)} className="w-full mt-2 bg-white/10 py-3 rounded-full font-bold">إلغاء</button>
          </div>
        </div>
      )}
      {showEmoji && <div className="relative z-10 bg-[#122025] p-2 grid grid-cols-8 gap-1 shrink-0">{EMOJIS.map(e=> <button key={e} onClick={()=>setText(t=>t+e)} className="text-[20px] p-2">{e}</button>)}</div>}
    </div>
  )
}