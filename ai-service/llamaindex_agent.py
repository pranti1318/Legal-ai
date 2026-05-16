"""
LlamaIndex Workflow Agent Service
Handles communication with LlamaCloud workflows for document analysis
"""

import asyncio
import httpx
from typing import AsyncGenerator, Dict, Any, Optional
from llama_cloud import LlamaCloud
from workflows.client import WorkflowClient
import os
from dotenv import load_dotenv

load_dotenv()


class LlamaIndexAgent:
    def __init__(self):
        self.api_key = os.getenv("LLAMACLOUD_API_KEY")
        self.workflow_name = os.getenv("LLAMACLOUD_WORKFLOW_NAME", "process-file")
        self.base_url = os.getenv("LLAMACLOUD_DEPLOYMENT_URL", "https://api.cloud.llamaindex.ai/deployments/process-file")
        
        if not self.api_key:
            raise ValueError("LLAMACLOUD_API_KEY is not set in environment variables")
        
        self.llama_cloud = LlamaCloud(api_key=self.api_key)
        self._http_client = None
        self._workflow_client = None
    
    @property
    def http_client(self) -> httpx.AsyncClient:
        if self._http_client is None:
            self._http_client = httpx.AsyncClient(
                base_url=self.base_url,
                headers={"Authorization": f"Bearer {self.api_key}"},
                timeout=120.0
            )
        return self._http_client
    
    @property
    def workflow_client(self) -> WorkflowClient:
        if self._workflow_client is None:
            self._workflow_client = WorkflowClient(httpx_client=self.http_client)
        return self._workflow_client
    
    async def upload_file(self, file_path: str) -> str:
        """
        Upload a file to LlamaCloud and return the file_id
        """
        with open(file_path, "rb") as f:
            file = self.llama_cloud.files.create(file=f, purpose="user_data")
        return file.id
    
    async def run_workflow(self, file_id: str) -> str:
        """
        Start the workflow with the uploaded file and return handler_id
        """
        handler = await self.workflow_client.run_workflow_nowait(
            self.workflow_name,
            start_event={"file_id": file_id}
        )
        return handler.handler_id
    
    async def stream_workflow_events(self, handler_id: str) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Stream events from a running workflow
        """
        async for event in self.workflow_client.get_workflow_events(handler_id):
            yield {
                "type": event.type,
                "value": event.value,
                "sequence": getattr(event, 'sequence', None)
            }
    
    async def get_workflow_result(self, handler_id: str) -> Dict[str, Any]:
        """
        Get the final result of a workflow
        """
        result = await self.workflow_client.get_handler(handler_id)
        return result.result if hasattr(result, 'result') else result
    
    async def analyze_document(self, file_path: str) -> Dict[str, Any]:
        """
        Complete flow: Upload file -> Start workflow -> Return result
        """
        file_id = await self.upload_file(file_path)
        handler_id = await self.run_workflow(file_id)
        result = await self.get_workflow_result(handler_id)
        
        return {
            "file_id": file_id,
            "handler_id": handler_id,
            "result": result
        }
    
    async def analyze_document_streaming(self, file_path: str) -> tuple[str, AsyncGenerator]:
        """
        Complete flow with streaming: Upload file -> Start workflow -> Yield events
        Returns (handler_id, event_generator)
        """
        file_id = await self.upload_file(file_path)
        handler_id = await self.run_workflow(file_id)
        
        async def event_generator():
            async for event in self.stream_workflow_events(handler_id):
                yield event
        
        return handler_id, event_generator()
    
    async def close(self):
        """Close HTTP client"""
        if self._http_client:
            await self._http_client.aclose()


_agent_instance: Optional[LlamaIndexAgent] = None


def get_llamaindex_agent() -> LlamaIndexAgent:
    global _agent_instance
    if _agent_instance is None:
        _agent_instance = LlamaIndexAgent()
    return _agent_instance