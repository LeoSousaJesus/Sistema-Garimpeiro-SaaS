import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion'; // Note: motion/react is invalid, typically it's framer-motion
import { Loader2, Flame, Building2, MapPin, Mail, MessageCircle, MoreVertical, X, Send } from 'lucide-react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';

import { authFetch, API_BASE } from '../lib/api';

type Lead = {
  cnpj: string;
  razao_social: string | null;
  score: number | null;
  is_hot_lead: boolean | null;
  pipeline_stage: string | null;
  ai_urgencia: string | null;
  capital_social: number | null;
};

const STAGES = [
  { id: 'garimpado', title: 'Novos Leads', color: 'border-blue-500/30 bg-blue-500/10' },
  { id: 'enriquecido', title: 'Enriquecidos', color: 'border-indigo-500/30 bg-indigo-500/10' },
  { id: 'contato_feito', title: 'Contato Feito', color: 'border-amber-500/30 bg-amber-500/10' },
  { id: 'Em Conversa', title: 'Em Conversa', color: 'border-orange-500/30 bg-orange-500/10' },
  { id: 'reuniao_agendada', title: 'Reunião', color: 'border-purple-500/30 bg-purple-500/10' },
  { id: 'proposta_enviada', title: 'Proposta', color: 'border-emerald-500/30 bg-emerald-500/10' },
  { id: 'fechado', title: 'Fechado / Ganho', color: 'border-green-500/30 bg-green-500/10' },
];

type KanbanBoardProps = {
  handleProFeature?: (callback: () => void) => void;
};

export function KanbanBoard({ handleProFeature }: KanbanBoardProps) {
  const [columns, setColumns] = useState<Record<string, Lead[]>>({});
  const [loading, setLoading] = useState(true);
  
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [chatCnpj, setChatCnpj] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<any[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  const fetchPipeline = async () => {
    try {
      const res = await authFetch(`${API_BASE}/api/pipeline`);
      const data = await res.json();
      setColumns(data);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPipeline();
  }, []);

  const handleOpenChat = async (cnpj: string) => {
    if (handleProFeature) {
      handleProFeature(async () => {
        setChatCnpj(cnpj);
        setChatModalOpen(true);
        setChatLoading(true);
        try {
          const res = await authFetch(`${API_BASE}/api/leads/${cnpj}/chat`);
          if (res.ok) {
            const data = await res.json();
            setChatHistory(data);
          }
        } catch(e) {}
        setChatLoading(false);
      });
    } else {
      setChatCnpj(cnpj);
      setChatModalOpen(true);
      setChatLoading(true);
      try {
        const res = await authFetch(`${API_BASE}/api/leads/${cnpj}/chat`);
        if (res.ok) {
          const data = await res.json();
          setChatHistory(data);
        }
      } catch(e) {}
      setChatLoading(false);
    }
  };

  const onDragEnd = async (result: DropResult) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;
    if (destination.droppableId === source.droppableId && destination.index === source.index) return;

    const sourceStage = source.droppableId;
    const targetStage = destination.droppableId;
    const cnpj = draggableId;

    if (sourceStage === targetStage) {
        // Reordering in same column (optional locally)
        const newCols = { ...columns };
        const items = Array.from(newCols[sourceStage] || []);
        const [reorderedItem] = items.splice(source.index, 1);
        items.splice(destination.index, 0, reorderedItem);
        newCols[sourceStage] = items;
        setColumns(newCols);
        return;
    }

    // Optimistic UI update for cross-column
    setColumns(prev => {
      const newCols = { ...prev };
      const sourceItems = Array.from(newCols[sourceStage] || []);
      const targetItems = Array.from(newCols[targetStage] || []);
      
      const [movedItem] = sourceItems.splice(source.index, 1);
      movedItem.pipeline_stage = targetStage;
      targetItems.splice(destination.index, 0, movedItem);
      
      newCols[sourceStage] = sourceItems;
      newCols[targetStage] = targetItems;
      return newCols;
    });

    try {
      await authFetch(`${API_BASE}/api/leads/${cnpj}/pipeline-stage`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: targetStage })
      });
    } catch (e) {
      // Revert if error
      fetchPipeline();
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20"><Loader2 className="animate-spin text-purple-400" size={32} /></div>;
  }

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-8 snap-x">
        {STAGES.map(stage => (
          <Droppable droppableId={stage.id} key={stage.id}>
            {(provided, snapshot) => (
              <div 
                ref={provided.innerRef}
                {...provided.droppableProps}
                className={`flex-shrink-0 w-80 rounded-xl border ${stage.color} p-4 snap-start min-h-[60vh] transition-colors ${snapshot.isDraggingOver ? 'bg-white/5' : ''}`}
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-slate-200">{stage.title}</h3>
                  <span className="px-2 py-0.5 rounded-full bg-slate-800/50 text-slate-400 text-xs font-mono">
                    {columns[stage.id]?.length || 0}
                  </span>
                </div>

                <div className="space-y-3 min-h-[50px]">
                  {(columns[stage.id] || []).map((lead, index) => (
                    <Draggable key={lead.cnpj} draggableId={lead.cnpj} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          className={`bg-slate-800/90 border border-white/5 p-4 rounded-xl hover:border-white/20 transition-all shadow-lg ${snapshot.isDragging ? 'shadow-2xl scale-[1.02] rotate-1 ring-2 ring-purple-500/50' : ''}`}
                        >
                          <div className="flex justify-between items-start mb-2">
                            <div className="flex gap-2">
                              {lead.is_hot_lead && <Flame size={16} className="text-red-500 animate-pulse" />}
                              <h4 className="font-medium text-sm text-slate-100 truncate max-w-[200px]">
                                {lead.razao_social || 'Empresa Nova'}
                              </h4>
                            </div>
                            <MoreVertical size={14} className="text-slate-500" />
                          </div>
                          
                          <div className="text-xs font-mono text-slate-400 mb-3">{lead.cnpj}</div>
                          
                          <div className="flex items-center justify-between">
                            <div className={`px-2 py-0.5 rounded border text-xs font-bold ${lead.score && lead.score >= 80 ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-slate-700 text-slate-300 border-slate-600'}`}>
                              Score: {lead.score || 0}
                            </div>
                            
                            <div className="flex gap-2">
                              <button className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-purple-400"><Mail size={14} /></button>
                              <button onClick={() => handleOpenChat(lead.cnpj)} className="p-1.5 rounded-md hover:bg-white/10 text-slate-400 hover:text-green-400"><MessageCircle size={14} /></button>
                            </div>
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              </div>
            )}
          </Droppable>
        ))}
      </div>

      {chatModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[80vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-slate-800/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-green-500/20">
                  <MessageCircle size={20} className="text-green-400" />
                </div>
                <h3 className="font-bold text-slate-100">WhatsApp IA (SDR)</h3>
              </div>
              <button onClick={() => setChatModalOpen(false)} className="text-slate-400 hover:text-white">
                <X size={20} />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[url('https://i.imgur.com/3pLd27i.png')] bg-opacity-5">
              {chatLoading ? (
                <div className="flex justify-center py-10"><Loader2 className="animate-spin text-green-400" size={24} /></div>
              ) : chatHistory.length === 0 ? (
                <div className="text-center py-10 text-slate-500 text-sm">
                  Nenhuma conversa encontrada neste lead ainda.
                </div>
              ) : (
                chatHistory.map((msg, i) => (
                  <div key={i} className={`flex ${msg.sender === 'cliente' ? 'justify-start' : 'justify-end'}`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm shadow-sm ${msg.sender === 'cliente' ? 'bg-slate-800 text-slate-200 rounded-tl-none' : 'bg-green-600 text-white rounded-tr-none'}`}>
                      <p>{msg.message}</p>
                      <span className="text-[10px] opacity-60 mt-1 block text-right">
                        {new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
            
            <div className="p-4 bg-slate-800/50 border-t border-white/5 text-xs text-slate-400 text-center">
              As mensagens são enviadas e recebidas autonomamente pela IA.
            </div>
          </div>
        </div>
      )}
    </DragDropContext>
  );
}
