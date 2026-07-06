import csv
import json
import os
import datetime
from garimpeiro.config import OUTPUT_DIR
from garimpeiro.db import DatabaseManager
from garimpeiro.utils import logger

class Exporter:
    """Lê os leads enriquecidos do banco de dados e exporta para CSV/JSON."""
    
    def __init__(self):
        os.makedirs(OUTPUT_DIR, exist_ok=True)
        self.db = DatabaseManager()

    def exportar(self, prefixo: str = "leads_garimpados") -> None:
        """Busca do banco e exporta."""
        leads = self.db.buscar_todos_enriquecidos()
        
        if not leads:
            logger.warning("Nenhum lead enriquecido no banco para exportar.")
            return
            
        logger.info(f"Exportando {len(leads)} leads únicos do banco...")
        
        agora = datetime.datetime.now().strftime("%Y-%m-%d_%H-%M-%S")
        nome_base = f"{prefixo}_{agora}"
        
        caminho_csv = os.path.join(OUTPUT_DIR, f"{nome_base}.csv")
        caminho_json = os.path.join(OUTPUT_DIR, f"{nome_base}.json")
        
        # Exporta CSV
        try:
            with open(caminho_csv, mode='w', newline='', encoding='utf-8') as file:
                fieldnames = leads[0].to_dict().keys()
                writer = csv.DictWriter(file, fieldnames=fieldnames)
                
                writer.writeheader()
                for lead in leads:
                    writer.writerow(lead.to_dict())
            logger.info(f"✅ CSV exportado com sucesso: {caminho_csv}")
        except Exception as e:
            logger.error(f"Erro ao exportar CSV: {e}")
            
        # Exporta JSON
        try:
            with open(caminho_json, mode='w', encoding='utf-8') as file:
                json.dump([lead.to_dict() for lead in leads], file, ensure_ascii=False, indent=4)
            logger.info(f"✅ JSON exportado com sucesso: {caminho_json}")
        except Exception as e:
            logger.error(f"Erro ao exportar JSON: {e}")
