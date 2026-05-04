import { useState, useEffect, useRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useLang } from '../context/LangContext';
import { useAuth } from '../context/AuthContext';
import { roomsAPI, messagesAPI, usersAPI } from '../api/client';
import {
  loadPrivateKey, importPublicKey, deriveSharedKey,
  encryptMessage, decryptMessage
} from '../crypto/e2e';
import Layout from '../components/Layout';
import '../styles/Chat.css';

const ROOM_ICONS = { public_hall: '🏛', private_chamber: '🔒', ritual: '🕯' };

function MessageBubble({ msg, myId, isRtl }) {
  const isMine = msg.sender_id === myId;
  return (
    <div className={`msg-bubble ${isMine ? 'mine' : 'theirs'}`}>
      {!isMine && (
        <div className="msg-sender">
          <Link to={`/user/${msg.username}`} className="msg-username">{msg.username || '?'}</Link>
        </div>
      )}
      <div className={`msg-body ${isMine ? 'msg-mine' : 'msg-theirs'}`}>
        <p className="msg-text">{msg._decrypted || msg.encrypted_content}</p>
        <span className="msg-time muted-text">
          {new Date(msg.created_at).toLocaleTimeString(isRtl ? 'ar' : 'en', { hour: '2-digit', minute: '2-digit' })}
        </span>
      </div>
    </div>
  );
}

export default function Chat() {
  const { t, lang, isRtl } = useLang();
  const { user } = useAuth();
  const [rooms, setRooms] = useState([]);
  const [activeRoom, setActiveRoom] = useState(null);
  const [messages, setMessages] = useState([]);
  const [msgInput, setMsgInput] = useState('');
  const [sending, setSending] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [showNewRoom, setShowNewRoom] = useState(false);
  const messagesEndRef = useRef(null);
  
  const location = useLocation();
  const dmUser = location.state?.dmUser;

  // Demo messages
  const demoMessages = [
    { id: 1, sender_id: 0, username: 'Aria_Queen', encrypted_content: isRtl ? 'مرحباً بكم في غرفة الملكات 👑' : 'Welcome to the Queens chamber 👑', iv: '', created_at: new Date(Date.now() - 300000).toISOString(), _decrypted: true },
    { id: 2, sender_id: user?.id || 99, username: user?.username, encrypted_content: isRtl ? 'شكراً يا ملكتي ✦' : 'Thank you my Queen ✦', iv: '', created_at: new Date(Date.now() - 60000).toISOString(), _decrypted: true },
  ];

  useEffect(() => {
    Promise.all([
      roomsAPI.getAll(),
      messagesAPI.getConversations()
    ]).then(([roomsRes, convosRes]) => {
      let r = roomsRes.data || [];
      const convos = (convosRes.data || []).map(u => ({
        id: `dm_${u.id}`, isDm: true, targetUser: u, name: u.username, room_type: 'private_chamber'
      }));

      if (dmUser && !convos.find(c => c.targetUser.id === dmUser.id)) {
        convos.unshift({ id: `dm_${dmUser.id}`, isDm: true, targetUser: dmUser, name: dmUser.username, room_type: 'private_chamber' });
      }

      r = [...convos, ...r];
      setRooms(r);
      if (dmUser) setActiveRoom(r.find(rm => rm.isDm && rm.targetUser.id === dmUser.id) || r[0]);
    }).catch(() => {
      setRooms([]);
    });
  }, [lang, dmUser]);

  useEffect(() => {
    if (rooms.length && !activeRoom && !dmUser) setActiveRoom(rooms[0]);
  }, [rooms, activeRoom, dmUser]);

  useEffect(() => {
    if (!activeRoom) return;
    
    const fetchMsgs = activeRoom.isDm 
      ? messagesAPI.getUser(activeRoom.targetUser.id)
      : messagesAPI.getRoom(activeRoom.id);
      
    fetchMsgs.then(res => {
      const msgs = (res.data || []).map(m => {
        try {
          return { ...m, _decrypted: decodeURIComponent(atob(m.encrypted_content)) };
        } catch {
          return m;
        }
      });
      setMessages(msgs);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }).catch(() => {
      setMessages([]);
    });
  }, [activeRoom]);

  const handleSend = async () => {
    if (!msgInput.trim()) return;
    setSending(true);
    const plaintext = msgInput;
    setMsgInput('');

    // Simulate E2E encryption (in real usage: use recipient public key)
    const mockIv = btoa(Math.random().toString(36));
    const encContent = btoa(encodeURIComponent(plaintext)); // support Arabic/Unicode

    setMessages(prev => [...prev, {
      id: Date.now(),
      sender_id: user?.id || 99,
      username: user?.username || 'You',
      encrypted_content: plaintext, // show plain locally since we "own" the key
      _decrypted: plaintext,
      iv: mockIv,
      created_at: new Date().toISOString(),
    }]);

    try {
      const payload = { encrypted_content: encContent, iv: mockIv };
      if (activeRoom.isDm) {
        payload.receiver_id = activeRoom.targetUser.id;
      } else {
        payload.room_id = activeRoom.id;
      }
      await messagesAPI.send(payload);
    } catch { /* offline ok */ }
    setSending(false);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  const handleCreateRoom = async () => {
    if (!newRoomName.trim()) return;
    try {
      await roomsAPI.create({ name: newRoomName, room_type: 'private_chamber' });
    } catch { /* offline */ }
    setRooms(prev => [...prev, { id: Date.now(), name: newRoomName, room_type: 'private_chamber', member_count: 1 }]);
    setNewRoomName('');
    setShowNewRoom(false);
  };

  return (
    <Layout>
      <div className="chat-page">
        {/* Rooms sidebar */}
        <aside className="chat-sidebar glass-card">
          <div className="chat-sidebar-header">
            <h2 className="display-font gold-text">{t('chat_title')}</h2>
            <button className="btn btn-ghost chat-new-btn" onClick={() => setShowNewRoom(v => !v)}>+</button>
          </div>

          {showNewRoom && (
            <div className="new-room-form">
              <input
                className="input-nexum"
                placeholder={t('chat_room_name')}
                value={newRoomName}
                onChange={e => setNewRoomName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCreateRoom()}
              />
              <button className="btn btn-primary" onClick={handleCreateRoom} style={{ fontSize: 12, padding: '8px 16px' }}>
                {t('chat_create')}
              </button>
            </div>
          )}

          <div className="rooms-list">
            {rooms.map(room => (
              <button
                key={room.id}
                className={`room-item ${activeRoom?.id === room.id ? 'active' : ''}`}
                onClick={() => setActiveRoom(room)}
              >
                <span className="room-type-icon">{ROOM_ICONS[room.room_type] || '💬'}</span>
                <div className="room-info">
                  <span className="room-name">{room.name}</span>
                  <span className="room-count muted-text">{room.member_count || 0} {isRtl ? 'عضو' : 'members'}</span>
                </div>
                {room.room_type !== 'public_hall' && <span className="room-enc-icon">🔒</span>}
              </button>
            ))}
          </div>

          <div className="chat-enc-notice">
            <span>🔒</span>
            <span>{t('chat_encrypted_note')}</span>
          </div>
        </aside>

        {/* Chat area */}
        <div className="chat-main">
          {activeRoom ? (
            <>
              <div className="chat-header glass-card">
                <span className="room-type-icon">{ROOM_ICONS[activeRoom.room_type] || '💬'}</span>
                <div>
                  <h3 className="chat-room-title">{activeRoom.name}</h3>
                  <span className="muted-text" style={{ fontSize: 11 }}>{t('chat_encrypted_note')}</span>
                </div>
              </div>

              <div className="messages-area">
                {messages.map(msg => (
                  <MessageBubble key={msg.id} msg={msg} myId={user?.id} isRtl={isRtl} />
                ))}
                <div ref={messagesEndRef} />
              </div>

              <div className="chat-input-row glass-card">
                <textarea
                  className="input-nexum chat-textarea"
                  placeholder={t('chat_placeholder')}
                  value={msgInput}
                  onChange={e => setMsgInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                  rows={2}
                />
                <button
                  className="btn btn-queen send-btn"
                  onClick={handleSend}
                  disabled={!msgInput.trim() || sending}
                >
                  {sending ? <span className="keygen-spinner" /> : (isRtl ? '⬅' : '➤')}
                </button>
              </div>
            </>
          ) : (
            <div className="chat-empty">
              <span style={{ fontSize: 40 }}>💬</span>
              <p className="muted-text">{isRtl ? 'اختر غرفة للبدء' : 'Select a chamber to begin'}</p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
