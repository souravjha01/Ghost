import { DependencyGraph, DependencyNode } from '../models/types.js';

export class SimpleDependencyGraph implements DependencyGraph {
  public nodes: Map<string, DependencyNode> = new Map();

  getNeighbors(filePath: string): string[] {
    const node = this.nodes.get(filePath);
    if (!node) return [];
    
    return node.imports
      .map((imp) => imp.resolvedPath)
      .filter((path): path is string => path !== undefined);
  }
}

export class SimpleDependencyGraphBuilder {
  private graph = new SimpleDependencyGraph();

  addNode(node: DependencyNode): void {
    this.graph.nodes.set(node.filePath, node);
  }

  build(): DependencyGraph {
    return this.graph;
  }
}
